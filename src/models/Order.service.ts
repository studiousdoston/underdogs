import mongoose, { ClientSession, HydratedDocument } from "mongoose";
import { shapeIntoMongooseObjectId } from "../libs/config.js";
import { AccessoryStatus } from "../libs/enums/accessory.enum.js";
import { ClothStatus } from "../libs/enums/cloth.enum.js";
import { DEFAULT_COUNTRY } from "../libs/enums/country.enum.js";
import { ItemType, OrderStatus } from "../libs/enums/order.enum.js";
import { ProductColor } from "../libs/enums/product.enum.js";
import Errors, { HttpCode, Message } from "../libs/Errors.js";
import { Member } from "../libs/types/member.js";
import {
  AvailableProduct,
  Order,
  OrderAddress,
  OrderInquiry,
  OrderItem,
  OrderItemInput,
} from "../libs/types/order.js";
import { ColorEntry, Product, SizeStock } from "../libs/types/product.js";
import AccessoryModel from "../schema/Accessory.model.js";
import ClothModel from "../schema/Cloth.model.js";
import MemberModel from "../schema/Member.model.js";
import OrderModel from "../schema/Order.model.js";
import OrderItemModel from "../schema/OrderItem.model.js";
import {
  getDiscountedPrice,
  getShippingFee,
  roundPrice,
} from "../libs/utils/price.js";
import { toOrderObjectId } from "../libs/utils/objectId.js";
import { getColors } from "../libs/utils/productColors.js";
import { formatColor, formatSize } from "../libs/utils/productFormat.js";
import SettingService from "./Setting.service.js";
import AddressService from "./Address.service.js";
import StockService from "./Stock.service.js";

type CurrentPrice = Pick<
  AvailableProduct,
  "price" | "originalPrice" | "discount"
>;

const PRICES_CHANGED = "Prices have changed. Please check the new total.";
const CHOOSE_ADDRESS = "Please choose a delivery address.";
const CHOOSE_COLOR = "Please choose a color.";
const RELOAD_PAGE = "Please reload the page and try again.";

class OrderService {
  private readonly memberModel: typeof MemberModel;
  private readonly orderModel: typeof OrderModel;
  private readonly orderItemModel: typeof OrderItemModel;
  private readonly clothModel: typeof ClothModel;
  private readonly accessoryModel: typeof AccessoryModel;
  private readonly settingService: SettingService;
  private readonly addressService: AddressService;
  private readonly stockService: StockService;

  constructor() {
    this.memberModel = MemberModel;
    this.orderModel = OrderModel;
    this.orderItemModel = OrderItemModel;
    this.clothModel = ClothModel;
    this.accessoryModel = AccessoryModel;
    this.settingService = new SettingService();
    this.addressService = new AddressService();
    this.stockService = new StockService();
  }
  //!----- createOrder -----//
  //* Single-item add to cart; reuses createOrderBulk so both share price rules
  public async createOrder(
    member: Member,
    input: OrderItemInput,
  ): Promise<Order> {
    const { items: _items, ...order } = await this.createOrderBulk(member, [
      input,
    ]);
    return order;
  }

  //!----- createOrderBulk -----//
  //* Adds all items to the cart in one transaction; any error rolls everything back
  public async createOrderBulk(
    member: Member,
    items: OrderItemInput[],
  ): Promise<Order & { items: OrderItem[] }> {
    if (!items.length) {
      throw new Errors(HttpCode.BAD_REQUEST, Message.SOMETHING_WENT_WRONG);
    }

    return mongoose.connection.transaction(async (session) => {
      const order = await this.getOrCreateCartOrder(member._id, session);

      for (const input of items) {
        const product = await this.findAvailableProduct(input, session);
        await this.addItemToOrder(order._id, input, product, session);
      }

      return this.updateOrderTotal(order, session);
    });
  }

  //!----- getOrCreateCartOrder -----//
  //* Returns the member's IN_CART order, creating an empty one if needed
  private async getOrCreateCartOrder(
    memberId: Member["_id"],
    session: ClientSession,
  ): Promise<HydratedDocument<Order>> {
    const order = await this.orderModel
      .findOne({ memberId, orderStatus: OrderStatus.IN_CART })
      .session(session)
      .exec();
    if (order) return order;

    const [newOrder] = await this.orderModel.create(
      [
        {
          memberId,
          orderStatus: OrderStatus.IN_CART,
          orderTotal: 0,
          orderDelivery: 0,
        },
      ],
      { session },
    );
    return newOrder;
  }

  //!----- findAvailableProduct -----//
  //* Finds an ACTIVE product, then the color, then the size with enough stock; returns name, color and prices
  private async findAvailableProduct(
    input: OrderItemInput,
    session: ClientSession,
  ): Promise<AvailableProduct> {
    const product = await this.findActiveProduct(input, session);
    const name = this.getProductName(product);
    const colors = getColors(product);
    const chosen = this.chooseColor(name, colors, input);
    this.ensureEnoughStock(name, chosen, input);

    return {
      name,
      color: chosen.color,
      hasOneColor: colors.length === 1,
      image: chosen.images[0],
      ...this.getPriceInfo(product),
    };
  }

  //!----- findActiveProduct -----//
  private async findActiveProduct(
    input: OrderItemInput,
    session: ClientSession,
  ): Promise<Product> {
    const productObjectId = shapeIntoMongooseObjectId(input.productId);

    const product: Product | null =
      input.itemType === ItemType.CLOTH
        ? await this.clothModel
            .findOne({ _id: productObjectId, clothStatus: ClothStatus.ACTIVE })
            .session(session)
            .lean()
            .exec()
        : await this.accessoryModel
            .findOne({
              _id: productObjectId,
              accessoryStatus: AccessoryStatus.ACTIVE,
            })
            .session(session)
            .lean()
            .exec();
    if (!product) throw new Errors(HttpCode.NOT_FOUND, Message.NO_DATA_FOUND);
    return product;
  }

  //!----- getProductName -----//
  private getProductName(product: Product): string {
    return "clothName" in product ? product.clothName : product.accessoryName;
  }

  //!----- chooseColor -----//
  //* The color that was sent, or the only color of the product if none was sent
  private chooseColor(
    name: string,
    colors: ColorEntry<SizeStock>[],
    { itemColor }: OrderItemInput,
  ): ColorEntry<SizeStock> {
    if (!itemColor && colors.length > 1)
      throw new Errors(HttpCode.BAD_REQUEST, CHOOSE_COLOR);

    const chosen = itemColor
      ? colors.find((entry) => entry.color === itemColor)
      : colors[0];
    if (!chosen) throw this.colorNotAvailableError(name);
    return chosen;
  }

  //!----- ensureEnoughStock -----//
  private ensureEnoughStock(
    name: string,
    { color, variants }: ColorEntry<SizeStock>,
    { itemSize, itemQuantity }: OrderItemInput,
  ): void {
    const variant = variants.find((v) => v.size === itemSize);
    if (!variant || variant.stock < itemQuantity)
      throw this.notEnoughStockError(name, itemSize, color);
  }

  //!----- colorNotAvailableError -----//
  //* An unknown color, or a product that has no colors yet
  private colorNotAvailableError(name: string): Errors {
    return new Errors(
      HttpCode.BAD_REQUEST,
      `${name} is not available in this color`,
    );
  }

  //!----- notEnoughStockError -----//
  private notEnoughStockError(
    name: string,
    size: string,
    color?: ProductColor,
  ): Errors {
    const choice = color
      ? `${formatColor(color)}, ${formatSize(size)}`
      : formatSize(size);
    return new Errors(
      HttpCode.BAD_REQUEST,
      `${name} (${choice}) is not available in this quantity`,
    );
  }

  //!----- getPriceInfo -----//
  //* Current discounted price, original price and discount of a product
  private getPriceInfo(product: Product): CurrentPrice {
    const isCloth = "clothPrice" in product;
    const originalPrice = isCloth ? product.clothPrice : product.accessoryPrice;
    const discount =
      (isCloth ? product.clothDiscount : product.accessoryDiscount) ?? 0;

    return {
      price: getDiscountedPrice(originalPrice, discount),
      originalPrice,
      discount,
    };
  }

  //!----- getCurrentPrice -----//
  //* Current price of an order item's product, or null if the product is gone
  private async getCurrentPrice(
    item: OrderItem,
    session?: ClientSession,
  ): Promise<CurrentPrice | null> {
    const product = await this.findItemProduct(item, session);
    return product ? this.getPriceInfo(product) : null;
  }

  //!----- findItemProduct -----//
  //* The product of an order item in any status, or null if it is gone
  private async findItemProduct(
    item: OrderItem,
    session?: ClientSession,
  ): Promise<Product | null> {
    return item.itemType === ItemType.CLOTH
      ? this.clothModel
          .findById(item.productId)
          .session(session ?? null)
          .lean()
          .exec()
      : this.accessoryModel
          .findById(item.productId)
          .session(session ?? null)
          .lean()
          .exec();
  }

  //!----- hasPriceChanged -----//
  //* True if any saved price field differs from the product's current values
  private hasPriceChanged(item: OrderItem, current: CurrentPrice): boolean {
    return (
      item.itemPriceAtPurchase !== current.price ||
      item.itemOriginalPrice !== current.originalPrice ||
      item.itemDiscount !== current.discount
    );
  }

  //!----- addItemToOrder -----//
  //* Bumps quantity and refreshes prices if already in the order, else adds it
  private async addItemToOrder(
    orderId: Order["_id"],
    input: OrderItemInput,
    product: AvailableProduct,
    session: ClientSession,
  ): Promise<void> {
    const productObjectId = shapeIntoMongooseObjectId(input.productId);
    const existingItem = await this.findSameItem(
      orderId,
      input,
      product,
      session,
    );

    if (existingItem) {
      existingItem.itemColor = product.color;
      existingItem.itemQuantity += input.itemQuantity;
      existingItem.itemPriceAtPurchase = product.price;
      existingItem.itemOriginalPrice = product.originalPrice;
      existingItem.itemDiscount = product.discount;
      existingItem.itemImage = product.image;
      await existingItem.save({ session });
      return;
    }

    await this.orderItemModel.create(
      [
        {
          orderId,
          productId: productObjectId,
          itemType: input.itemType,
          itemColor: product.color,
          itemSize: input.itemSize,
          itemQuantity: input.itemQuantity,
          itemPriceAtPurchase: product.price,
          itemOriginalPrice: product.originalPrice,
          itemDiscount: product.discount,
          itemName: product.name,
          itemImage: product.image,
        },
      ],
      { session },
    );
  }

  //!----- findSameItem -----//
  //* Same product, color and size. If the product has one color, an old item without a color is the same too
  private async findSameItem(
    orderId: Order["_id"],
    input: OrderItemInput,
    { color, hasOneColor }: AvailableProduct,
    session: ClientSession,
  ): Promise<HydratedDocument<OrderItem> | null> {
    return this.orderItemModel
      .findOne({
        orderId,
        productId: shapeIntoMongooseObjectId(input.productId),
        itemSize: input.itemSize,
        itemColor: hasOneColor ? { $in: [color, null] } : color,
      })
      .session(session)
      .exec();
  }

  //!----- updateOrderTotal -----//
  //* Recalculates the total from all items; returns the order with its items
  private async updateOrderTotal(
    order: HydratedDocument<Order>,
    session: ClientSession,
  ): Promise<Order & { items: OrderItem[] }> {
    const allItems = await this.orderItemModel
      .find({ orderId: order._id })
      .session(session)
      .exec();

    order.orderTotal = roundPrice(
      allItems.reduce(
        (sum, i) => sum + i.itemPriceAtPurchase * i.itemQuantity,
        0,
      ),
    );
    //* orderTotal = products after discounts, without shipping.
    //* The fee depends on the delivery country, so it stays 0 until payment
    order.orderDelivery = 0;
    await order.save({ session });

    return { ...order.toObject(), items: allItems };
  }

  //!----- refreshCartPrices -----//
  //* Moves the member's IN_CART order to current prices; other orders are never touched.
  //* Older carts still have a saved shipping fee, which goes back to 0 here
  private async refreshCartPrices(memberId: string): Promise<void> {
    await mongoose.connection.transaction(async (session) => {
      const order = await this.orderModel
        .findOne({
          memberId: shapeIntoMongooseObjectId(memberId),
          orderStatus: OrderStatus.IN_CART,
        })
        .session(session)
        .exec();
      if (!order) return;

      const items = await this.orderItemModel
        .find({ orderId: order._id })
        .session(session)
        .exec();
      const pricesChanged = await this.refreshItemPrices(items, session);
      if (!pricesChanged && order.orderDelivery === 0) return;

      // force a write on the order so a concurrent payOrder conflicts and retries
      order.markModified("orderTotal");
      await this.updateOrderTotal(order, session);
    });
  }

  //!----- refreshItemPrices -----//
  //* Saves current prices on items whose price changed; returns true if any did
  private async refreshItemPrices(
    items: HydratedDocument<OrderItem>[],
    session: ClientSession,
  ): Promise<boolean> {
    let changed = false;

    for (const item of items) {
      const current = await this.getCurrentPrice(item, session);
      if (!current || !this.hasPriceChanged(item, current)) continue;

      item.itemPriceAtPurchase = current.price;
      item.itemOriginalPrice = current.originalPrice;
      item.itemDiscount = current.discount;
      await item.save({ session });
      changed = true;
    }

    return changed;
  }

  //!----- getMyOrders -----//
  public async getMyOrders(
    memberId: string,
    inquiry: OrderInquiry,
  ): Promise<{ data: (Order & { items: OrderItem[] })[]; total: number }> {
    await this.refreshCartPrices(memberId);
    const memberObjectId = shapeIntoMongooseObjectId(memberId);
    const { page = 1, limit = 5, orderStatus } = inquiry;

    const filter: Record<string, unknown> = {
      memberId: memberObjectId,
    };

    if (orderStatus) filter.orderStatus = orderStatus;

    const [orders, total] = await Promise.all([
      this.orderModel
        .find(filter)
        .sort({ createdAt: -1 })
        .skip((page - 1) * limit)
        .limit(limit)
        .lean()
        .exec(),
      this.orderModel.countDocuments(filter).exec(),
    ]);

    const orderIds = orders.map((o) => o._id);
    const items = await this.orderItemModel
      .find({ orderId: { $in: orderIds } })
      .lean()
      .exec();

    const data = orders.map((order) => ({
      ...order,
      items: items.filter((i) => i.orderId.toString() === order._id.toString()),
    }));

    return { data, total };
  }

  //!----- getOrderById -----//
  //* Only a cart gets current prices; PAID, DELIVERED and CANCELLED orders are returned as saved
  public async getOrderById(
    orderId: string,
    memberId: string,
  ): Promise<Order & { items: OrderItem[] }> {
    const orderObjectId = toOrderObjectId(orderId);
    const memberObjectId = shapeIntoMongooseObjectId(memberId);

    const order = await this.findOrderWithItems(orderObjectId, memberObjectId);
    if (order.orderStatus !== OrderStatus.IN_CART) return order;

    await this.refreshCartPrices(memberId);
    return this.findOrderWithItems(orderObjectId, memberObjectId);
  }

  //!----- findOrderWithItems -----//
  //* Loads the member's order and its items in parallel; 404 if the order isn't theirs or doesn't exist
  private async findOrderWithItems(
    orderId: Order["_id"],
    memberId: Member["_id"],
  ): Promise<Order & { items: OrderItem[] }> {
    const [order, items] = await Promise.all([
      this.orderModel.findOne({ _id: orderId, memberId }).lean().exec(),
      this.orderItemModel.find({ orderId }).lean().exec(),
    ]);
    if (!order) throw new Errors(HttpCode.NOT_FOUND, Message.NO_DATA_FOUND);

    return { ...order, items };
  }

  //!----- payOrder -----//
  //* Pays an order in one transaction; any error rolls everything back
  public async payOrder(
    orderId: string,
    memberId: string,
    addressId: unknown,
    shippingFee: unknown,
  ): Promise<Order> {
    this.assertShippingFeeSent(shippingFee);

    return mongoose.connection.transaction(async (session) => {
      //* Writes to the member, so deleting the account at the same moment conflicts with this payment
      //* and one of the two retries. Only reading the member would not conflict
      await this.lockMember(memberId, session);
      const address = await this.getDeliveryAddress(memberId, addressId, session);
      const orderObjectId = toOrderObjectId(orderId);
      const cart = await this.getOrderToPay(orderObjectId, memberId, session);
      const currentFee = await this.getCurrentShippingFee(
        address,
        cart.orderTotal,
        session,
      );
      this.ensureShippingUnchanged(shippingFee, currentFee);

      const order = await this.markOrderAsPaid(
        orderObjectId,
        memberId,
        address,
        currentFee,
        session,
      );
      const items = await this.getItemsToPay(orderObjectId, session);
      await this.ensurePricesUnchanged(items, session);
      await this.addMissingColors(items, session);

      for (const item of items) {
        await this.reduceStock(item, session);
      }

      return order;
    });
  }

  //!----- assertShippingFeeSent -----//
  //* The fee the customer saw must be a real number; a numeric string is refused too
  private assertShippingFeeSent(shippingFee: unknown): void {
    if (!Number.isFinite(shippingFee))
      throw new Errors(HttpCode.BAD_REQUEST, RELOAD_PAGE);
  }

  //!----- lockMember -----//
  //* $inc always changes the document (a write without a change would not conflict);
  //* updatedAt stays as it is
  private async lockMember(
    memberId: string,
    session: ClientSession,
  ): Promise<void> {
    const result = await this.memberModel
      .updateOne(
        { _id: shapeIntoMongooseObjectId(memberId) },
        { $inc: { __v: 1 } },
        { session, timestamps: false },
      )
      .exec();
    if (result.matchedCount === 0)
      throw new Errors(HttpCode.UNAUTHORIZED, Message.NOT_AUTHENTICATED);
  }

  //!----- getDeliveryAddress -----//
  //* Copy of one of the member's addresses; the same 400 for missing, invalid or someone else's id
  private async getDeliveryAddress(
    memberId: string,
    addressId: unknown,
    session: ClientSession,
  ): Promise<OrderAddress> {
    const address =
      typeof addressId === "string"
        ? await this.addressService.getAddress(memberId, addressId, session)
        : null;
    if (!address) throw new Errors(HttpCode.BAD_REQUEST, CHOOSE_ADDRESS);

    return {
      country: address.country,
      postalCode: address.postalCode,
      address: address.address,
      addressDetail: address.addressDetail,
      city: address.city,
      region: address.region,
    };
  }

  //!----- getOrderToPay -----//
  //* The member's unpaid order; a parallel cart change makes the transaction retry
  private async getOrderToPay(
    orderId: Order["_id"],
    memberId: string,
    session: ClientSession,
  ): Promise<Order> {
    const order = await this.orderModel
      .findOne({
        _id: orderId,
        memberId: shapeIntoMongooseObjectId(memberId),
        orderStatus: OrderStatus.IN_CART,
      })
      .session(session)
      .lean()
      .exec();
    if (!order) {
      throw new Errors(HttpCode.BAD_REQUEST, Message.SOMETHING_WENT_WRONG);
    }
    return order;
  }

  //!----- getCurrentShippingFee -----//
  //* Real fee for this address and products total under the current store settings
  private async getCurrentShippingFee(
    address: OrderAddress,
    productsTotal: number,
    session: ClientSession,
  ): Promise<number> {
    const settings = await this.settingService.getSettings(session);
    const country = address.country ?? DEFAULT_COUNTRY;
    return getShippingFee(country, productsTotal, settings);
  }

  //!----- ensureShippingUnchanged -----//
  //* Blocks payment if the fee the customer saw isn't the real one; it is only compared, never saved
  private ensureShippingUnchanged(seenFee: unknown, currentFee: number): void {
    if (seenFee !== currentFee) {
      throw new Errors(HttpCode.BAD_REQUEST, PRICES_CHANGED);
    }
  }

  //!----- markOrderAsPaid -----//
  //* IN_CART -> PAID, saves the shipping fee, address copy and payment time in one query, so the same order can't be paid twice
  private async markOrderAsPaid(
    orderId: Order["_id"],
    memberId: string,
    address: OrderAddress,
    shippingFee: number,
    session: ClientSession,
  ): Promise<Order> {
    const order = await this.orderModel
      .findOneAndUpdate(
        {
          _id: orderId,
          memberId: shapeIntoMongooseObjectId(memberId),
          orderStatus: OrderStatus.IN_CART,
        },
        {
          orderStatus: OrderStatus.PAID,
          orderDelivery: shippingFee,
          orderAddress: address,
          orderPaidAt: new Date(),
        },
        { returnDocument: "after", session },
      )
      .exec();
    if (!order) {
      throw new Errors(HttpCode.BAD_REQUEST, Message.SOMETHING_WENT_WRONG);
    }
    return order;
  }

  //!----- getItemsToPay -----//
  //* Loads the order's items; an empty order can't be paid
  private async getItemsToPay(
    orderId: Order["_id"],
    session: ClientSession,
  ): Promise<HydratedDocument<OrderItem>[]> {
    const items = await this.orderItemModel
      .find({ orderId })
      .session(session)
      .exec();
    if (!items.length) {
      throw new Errors(HttpCode.BAD_REQUEST, Message.SOMETHING_WENT_WRONG);
    }
    return items;
  }

  //!----- ensurePricesUnchanged -----//
  //* Blocks payment if any item's saved price no longer matches the product
  private async ensurePricesUnchanged(
    items: OrderItem[],
    session: ClientSession,
  ): Promise<void> {
    for (const item of items) {
      const current = await this.getCurrentPrice(item, session);
      if (current && this.hasPriceChanged(item, current)) {
        throw new Errors(HttpCode.BAD_REQUEST, PRICES_CHANGED);
      }
    }
  }

  //!----- addMissingColors -----//
  //* Cart items from before the colors get the only color of their product. It is saved, so a
  //* cancelled order gives the stock back to the right color
  private async addMissingColors(
    items: HydratedDocument<OrderItem>[],
    session: ClientSession,
  ): Promise<void> {
    for (const item of items) {
      if (item.itemColor) continue;
      item.itemColor = await this.findOnlyColor(item, session);
      await item.save({ session });
    }
  }

  //!----- findOnlyColor -----//
  private async findOnlyColor(
    item: OrderItem,
    session: ClientSession,
  ): Promise<ProductColor> {
    const product = await this.findItemProduct(item, session);
    const colors = product ? getColors(product) : [];
    if (!colors.length) throw this.notEnoughStockError(item.itemName, item.itemSize);
    if (colors.length > 1) {
      throw new Errors(
        HttpCode.BAD_REQUEST,
        `${item.itemName} now has several colors. Please delete this order and choose a color.`,
      );
    }
    return colors[0].color;
  }

  //!----- reduceStock -----//
  //* Reduces stock for one item; fails if its color and size doesn't have enough left
  private async reduceStock(
    item: OrderItem,
    session: ClientSession,
  ): Promise<void> {
    const taken = await this.stockService.takeStock(item, session);
    if (!taken)
      throw this.notEnoughStockError(
        item.itemName,
        item.itemSize,
        item.itemColor,
      );
  }

  //!----- cancelOrder -----//
  //* The IN_CART check is part of the update, so an order paid meanwhile can't be cancelled
  public async cancelOrder(orderId: string, memberId: string): Promise<Order> {
    const cart = this.cartFilter(orderId, memberId);
    const order = await this.orderModel
      .findOneAndUpdate(
        cart,
        { orderStatus: OrderStatus.CANCELLED },
        { returnDocument: "after" },
      )
      .exec();
    if (!order) throw await this.notInCartError(cart);
    return order;
  }

  //!----- deleteOrder -----//
  //* One transaction: the unpaid order, then its items; a payment at the same moment makes one of the two retry
  public async deleteOrder(orderId: string, memberId: string): Promise<void> {
    const cart = this.cartFilter(orderId, memberId);

    await mongoose.connection.transaction(async (session) => {
      const result = await this.orderModel.deleteOne(cart, { session }).exec();
      if (!result.deletedCount) throw await this.notInCartError(cart, session);

      await this.orderItemModel
        .deleteMany({ orderId: cart._id }, { session })
        .exec();
    });
  }

  //!----- cartFilter -----//
  //* Matches the order only while it is unpaid and belongs to this member
  private cartFilter(orderId: string, memberId: string) {
    return {
      _id: toOrderObjectId(orderId),
      memberId: shapeIntoMongooseObjectId(memberId),
      orderStatus: OrderStatus.IN_CART,
    };
  }

  //!----- notInCartError -----//
  //* 404 if the member has no such order, 400 if it isn't in the cart anymore
  private async notInCartError(
    { _id, memberId }: Pick<Order, "_id" | "memberId">,
    session?: ClientSession,
  ): Promise<Errors> {
    const exists = await this.orderModel
      .exists({ _id, memberId })
      .session(session ?? null)
      .exec();
    return exists
      ? new Errors(HttpCode.BAD_REQUEST, Message.SOMETHING_WENT_WRONG)
      : new Errors(HttpCode.NOT_FOUND, Message.NO_DATA_FOUND);
  }
}

export default OrderService;
