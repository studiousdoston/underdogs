import mongoose, {
  ClientSession,
  HydratedDocument,
  UpdateWriteOpResult,
} from "mongoose";
import { shapeIntoMongooseObjectId } from "../libs/config.js";
import {
  AccessorySize,
  AccessoryStatus,
} from "../libs/enums/accessory.enum.js";
import { ClothSize, ClothStatus } from "../libs/enums/cloth.enum.js";
import { ItemType, OrderStatus } from "../libs/enums/order.enum.js";
import Errors, { HttpCode, Message } from "../libs/Errors.js";
import { Accessory } from "../libs/types/accessory.js";
import { Cloth } from "../libs/types/cloth.js";
import { Member } from "../libs/types/member.js";
import {
  Order,
  OrderInquiry,
  OrderItem,
  OrderItemInput,
} from "../libs/types/order.js";
import AccessoryModel from "../schema/Accessory.model.js";
import ClothModel from "../schema/Cloth.model.js";
import OrderModel from "../schema/Order.model.js";
import OrderItemModel from "../schema/OrderItem.model.js";

class OrderService {
  private readonly orderModel: typeof OrderModel;
  private readonly orderItemModel: typeof OrderItemModel;
  private readonly clothModel: typeof ClothModel;
  private readonly accessoryModel: typeof AccessoryModel;

  constructor() {
    this.orderModel = OrderModel;
    this.orderItemModel = OrderItemModel;
    this.clothModel = ClothModel;
    this.accessoryModel = AccessoryModel;
  }
  //!----- createOrder -----//
  public async createOrder(
    member: Member,
    input: OrderItemInput,
  ): Promise<Order> {
    const productObjectId = shapeIntoMongooseObjectId(input.productId);

    // 1. Look up the product to get its current name, price, and validate stock
    let product: Cloth | Accessory | null = null;
    if (input.itemType === ItemType.CLOTH) {
      product = await this.clothModel.findById(productObjectId).lean().exec();
    } else {
      product = await this.accessoryModel
        .findById(productObjectId)
        .lean()
        .exec();
    }
    if (!product) throw new Errors(HttpCode.NOT_FOUND, Message.NO_DATA_FOUND);

    const variants =
      "clothVariants" in product
        ? product.clothVariants
        : product.accessoryVariants;

    const matchedVariant = (variants as { size: string; stock: number }[]).find(
      (v) => v.size === input.itemSize,
    );
    if (!matchedVariant || matchedVariant.stock < input.itemQuantity) {
      throw new Errors(HttpCode.BAD_REQUEST, Message.SOMETHING_WENT_WRONG);
    }

    const price =
      "clothPrice" in product ? product.clothPrice : product.accessoryPrice;
    const name =
      "clothName" in product ? product.clothName : product.accessoryName;

    // 2. Find or create the member's active cart order
    let order = await this.orderModel
      .findOne({
        memberId: member._id,
        orderStatus: OrderStatus.IN_CART,
      })
      .exec();

    if (!order) {
      order = await this.orderModel.create({
        memberId: member._id,
        orderStatus: OrderStatus.IN_CART,
        orderTotal: 0,
        orderDelivery: 0,
      });
    }

    // 3. Check if this exact product+size is already in the cart — bump quantity instead of duplicating
    const existingItem = await this.orderItemModel
      .findOne({
        orderId: order._id,
        productId: productObjectId,
        itemSize: input.itemSize,
      })
      .exec();

    if (existingItem) {
      existingItem.itemQuantity += input.itemQuantity;
      await existingItem.save();
    } else {
      await this.orderItemModel.create({
        orderId: order._id,
        productId: productObjectId,
        itemType: input.itemType,
        itemSize: input.itemSize,
        itemQuantity: input.itemQuantity,
        itemPriceAtPurchase: price,
        itemName: name,
      });
    }

    // 4. Recalculate order total from all items
    const items = await this.orderItemModel.find({ orderId: order._id }).exec();
    order.orderTotal = items.reduce(
      (sum, i) => sum + i.itemPriceAtPurchase * i.itemQuantity,
      0,
    );
    await order.save();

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
  //* Finds an ACTIVE product whose size has enough stock; returns its name and price
  private async findAvailableProduct(
    input: OrderItemInput,
    session: ClientSession,
  ): Promise<{ name: string; price: number }> {
    const productObjectId = shapeIntoMongooseObjectId(input.productId);

    const product: Cloth | Accessory | null =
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

    const name =
      "clothName" in product ? product.clothName : product.accessoryName;
    const price =
      "clothPrice" in product ? product.clothPrice : product.accessoryPrice;
    const variants: { size: string; stock: number }[] =
      "clothVariants" in product
        ? product.clothVariants
        : product.accessoryVariants;

    const matchedVariant = variants.find((v) => v.size === input.itemSize);
    if (!matchedVariant || matchedVariant.stock < input.itemQuantity) {
      throw new Errors(
        HttpCode.BAD_REQUEST,
        `${name} (${input.itemSize}) is not available in this quantity`,
      );
    }

    return { name, price };
  }

  //!----- addItemToOrder -----//
  //* Bumps the quantity if this product + size is already in the order, else adds it
  private async addItemToOrder(
    orderId: Order["_id"],
    input: OrderItemInput,
    product: { name: string; price: number },
    session: ClientSession,
  ): Promise<void> {
    const productObjectId = shapeIntoMongooseObjectId(input.productId);

    const existingItem = await this.orderItemModel
      .findOne({
        orderId,
        productId: productObjectId,
        itemSize: input.itemSize,
      })
      .session(session)
      .exec();

    if (existingItem) {
      existingItem.itemQuantity += input.itemQuantity;
      await existingItem.save({ session });
      return;
    }

    await this.orderItemModel.create(
      [
        {
          orderId,
          productId: productObjectId,
          itemType: input.itemType,
          itemSize: input.itemSize,
          itemQuantity: input.itemQuantity,
          itemPriceAtPurchase: product.price,
          itemName: product.name,
        },
      ],
      { session },
    );
  }

  //!----- updateOrderTotal -----//
  //* Recalculates the total from all items and returns the order with its items
  private async updateOrderTotal(
    order: HydratedDocument<Order>,
    session: ClientSession,
  ): Promise<Order & { items: OrderItem[] }> {
    const allItems = await this.orderItemModel
      .find({ orderId: order._id })
      .session(session)
      .exec();

    order.orderTotal = allItems.reduce(
      (sum, i) => sum + i.itemPriceAtPurchase * i.itemQuantity,
      0,
    );
    await order.save({ session });

    return { ...order.toObject(), items: allItems };
  }

  //!----- getMyOrders -----//
  public async getMyOrders(
    memberId: string,
    inquiry: OrderInquiry,
  ): Promise<{ data: (Order & { items: OrderItem[] })[]; total: number }> {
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
  public async getOrderById(
    orderId: string,
    memberId: string,
  ): Promise<Order & { items: OrderItem[] }> {
    const orderObjectId = shapeIntoMongooseObjectId(orderId);
    const memberObjectId = shapeIntoMongooseObjectId(memberId);

    const order = await this.orderModel
      .findOne({ _id: orderObjectId, memberId: memberObjectId })
      .lean()
      .exec();
    if (!order) throw new Errors(HttpCode.NOT_FOUND, Message.NO_DATA_FOUND);

    const items = await this.orderItemModel
      .find({ orderId: orderObjectId })
      .lean()
      .exec();
    return { ...order, items };
  }

  //!----- payOrder -----//
  //* Pays an order in one transaction; any error rolls everything back
  public async payOrder(orderId: string, memberId: string): Promise<Order> {
    return mongoose.connection.transaction(async (session) => {
      const order = await this.markOrderAsPaid(orderId, memberId, session);
      const items = await this.getItemsToPay(orderId, session);

      for (const item of items) {
        await this.reduceStock(item, session);
      }

      return order;
    });
  }

  //!----- markOrderAsPaid -----//
  //* IN_CART -> PAID in one query, so the same order can't be paid twice
  private async markOrderAsPaid(
    orderId: string,
    memberId: string,
    session: ClientSession,
  ): Promise<Order> {
    const order = await this.orderModel
      .findOneAndUpdate(
        {
          _id: shapeIntoMongooseObjectId(orderId),
          memberId: shapeIntoMongooseObjectId(memberId),
          orderStatus: OrderStatus.IN_CART,
        },
        { orderStatus: OrderStatus.PAID },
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
    orderId: string,
    session: ClientSession,
  ): Promise<OrderItem[]> {
    const items = await this.orderItemModel
      .find({ orderId: shapeIntoMongooseObjectId(orderId) })
      .session(session)
      .exec();
    if (!items.length) {
      throw new Errors(HttpCode.BAD_REQUEST, Message.SOMETHING_WENT_WRONG);
    }
    return items;
  }

  //!----- reduceStock -----//
  //* Reduces stock for one item; fails if the size doesn't have enough left
  private async reduceStock(
    item: OrderItem,
    session: ClientSession,
  ): Promise<void> {
    const result =
      item.itemType === ItemType.CLOTH
        ? await this.reduceClothStock(item, session)
        : await this.reduceAccessoryStock(item, session);

    if (result.modifiedCount === 0) {
      throw new Errors(
        HttpCode.BAD_REQUEST,
        `${item.itemName} (${item.itemSize}) is not available in this quantity`,
      );
    }
  }

  //!----- reduceClothStock -----//
  //* Matches only an ACTIVE cloth whose size has enough stock
  private async reduceClothStock(
    item: OrderItem,
    session: ClientSession,
  ): Promise<UpdateWriteOpResult> {
    return this.clothModel
      .updateOne(
        {
          _id: item.productId,
          clothStatus: ClothStatus.ACTIVE,
          clothVariants: {
            $elemMatch: {
              size: item.itemSize as unknown as ClothSize,
              stock: { $gte: item.itemQuantity },
            },
          },
        },
        {
          $inc: {
            clothSoldNum: item.itemQuantity,
            "clothVariants.$.stock": -item.itemQuantity,
          },
        },
        { session },
      )
      .exec();
  }

  //!----- reduceAccessoryStock -----//
  //* Matches only an ACTIVE accessory whose size has enough stock
  private async reduceAccessoryStock(
    item: OrderItem,
    session: ClientSession,
  ): Promise<UpdateWriteOpResult> {
    return this.accessoryModel
      .updateOne(
        {
          _id: item.productId,
          accessoryStatus: AccessoryStatus.ACTIVE,
          accessoryVariants: {
            $elemMatch: {
              size: item.itemSize as unknown as AccessorySize,
              stock: { $gte: item.itemQuantity },
            },
          },
        },
        {
          $inc: {
            accessorySoldNum: item.itemQuantity,
            "accessoryVariants.$.stock": -item.itemQuantity,
          },
        },
        { session },
      )
      .exec();
  }

  //!----- cancelOrder -----//
  public async cancelOrder(orderId: string, memberId: string): Promise<Order> {
    const orderObjectId = shapeIntoMongooseObjectId(orderId);
    const memberObjectId = shapeIntoMongooseObjectId(memberId);

    const order = await this.orderModel
      .findOne({ _id: orderObjectId, memberId: memberObjectId })
      .exec();
    if (!order) throw new Errors(HttpCode.NOT_FOUND, Message.NO_DATA_FOUND);
    if (order.orderStatus !== OrderStatus.IN_CART) {
      throw new Errors(HttpCode.BAD_REQUEST, Message.SOMETHING_WENT_WRONG);
    }

    order.orderStatus = OrderStatus.CANCELLED;
    await order.save();
    return order;
  }
  //!----- deleteOrder -----//
  public async deleteOrder(orderId: string, memberId: string): Promise<void> {
    const orderObjectId = shapeIntoMongooseObjectId(orderId);
    const memberObjectId = shapeIntoMongooseObjectId(memberId);

    const order = await this.orderModel
      .findOne({ _id: orderObjectId, memberId: memberObjectId })
      .exec();
    if (!order) throw new Errors(HttpCode.NOT_FOUND, Message.NO_DATA_FOUND);
    if (order.orderStatus !== OrderStatus.IN_CART) {
      throw new Errors(HttpCode.BAD_REQUEST, Message.SOMETHING_WENT_WRONG);
    }

    await this.orderItemModel.deleteMany({ orderId: orderObjectId }).exec();
    await this.orderModel.deleteOne({ _id: orderObjectId }).exec();
  }
}

export default OrderService;
