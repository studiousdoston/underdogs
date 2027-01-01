# CLAUDE.md

## 1. Project & stack
Backend for **Underdogs**, an athletic apparel/accessories shop. One Express app serves two things:
- **Admin panel (SSR)** — EJS pages under `/admin` (orders, reviews, messages, clothes, accessories, collabs, users).
- **Storefront API (SPA)** — JSON endpoints under `/member` (auth, orders, reviews, messages, news) and `/product` (catalog, reviews).

Node + Express 5, TypeScript (strict, `module: NodeNext`, ESM `"type": "module"`), MongoDB + Mongoose 9,
`express-session` + `connect-mongo`, express-rate-limit, bcryptjs, multer + uuid (image uploads), sharp (cleaning photos), EJS, morgan, cors.

## 2. Folders (`src/`)
- `server.ts` — connects Mongoose, then `app.listen` (PORT default 3030).
- `app.ts` — middleware, sessions, view engine, router mounting.
- `routes/` — Express routers: `admin-router.ts` (/admin), `member-routers.ts` (/member), `product-routes.ts` (/product).
- `controllers/` — request handlers as plain objects typed `T`: admin, member, order, product, news and more.
- `models/` — **service classes** (`*.service.ts`): business logic + DB queries.
- `schema/` — **Mongoose schemas/models** (`*.model.ts`). Note: models/ = services, schema/ = Mongoose models.
- `libs/` — `Errors.ts`, `config.ts` (MORGAN_FORMAT, `shapeIntoMongooseObjectId`), `enums/`, `types/`
  (interfaces: `X`, `XInput`, `XUpdateInput`, `SessionRequest`), `utils/` (uploader, mongoose-error handler, accessory size validator, member rules).
- `views/` — EJS admin pages + `includes/header|footer`. `public/` — static css/js per page (e.g. `js/orders.js`).
- `uploads/` — multer output (`uploads/clothes`, `uploads/accessories`), served at `/uploads`.
- `scripts/products.ts` + `scripts/products/` — `clean` and `restore` for the products in the database (see "Product scripts").
- `scripts/sizes.ts` + `scripts/sizes/start.ts` — the start values of the size guides (see "Size guides").
- `scripts/reviews.ts` + `scripts/reviews/count.ts` — the stars on the products (see "Reviews").
- `scripts/shared/` — parts of all scripts: `run.ts` (options, summary, errors), `database.ts`, `products.ts` (both types with their
  field names), `plan.ts` (`previewOrWrite`: preview, backup, one transaction), `backup.ts`, `output.ts`. A new script uses them, never a copy.

## Reuse before writing (for all work)
- Before writing something new, look for an existing include, helper or service and use it.
- If the same logic is needed in a second place, move it into one shared file instead of copying it.
- Don't build shared code for something that is used only once.

## Working rules
- For every new step: first show a short plan and wait for the user's ok, before changing any file.
- If a message looks cut off, ask for the missing part first.
- Every action that deletes or removes something asks for confirmation first, and the question names what will be removed, for example
  "Remove the color Black with 18 pieces in stock?". Always use `confirmRemoval` in `public/js/confirm-removal.js` (loaded by the footer).
- Never touch the real database for development or tests, not even for reading (the server on port 3030 uses it too).
  Use only a temporary MongoDB (a replica set, because of the transactions) with a copy of the project, and remove both at the end.

## 3. Request flow
`route` → (`adminController.verifyAdmin` | `memberController.verifyMember` guard) → (optional upload from `libs/utils/uploader.ts`, in memory)
→ `controller` (reads `req.body/params/query`, builds typed input) → `service` method (`new XService()` at module top)
→ `schema` model (`this.xModel.find(...).lean().exec()`) → controller responds:
- SSR: `res.render("view", data)`, or `res.send('<script>alert(...); window.location.replace(...)</script>')` after form posts.
- SPA/AJAX: `res.status(HttpCode.OK).json({ data: result })` (lists with paging return `{ data, total }`).

## Product colors
- `clothColors` / `accessoryColors`: a list of `{ color, images, variants: [{ size, stock }] }` (`ColorEntry`, enum `ProductColor`). It is the only place
  with photos, sizes and stock. Price and discount stay on the product. Default `[]`.
- The rules are in `libs/utils/productColors.ts`, shared by both schemas: a color once per product, a size once per color, at most 5 images per color.
- A product without colors can't be ordered (400). The product page opens it without color boxes.
- `/product/collections`: a collab without its own image gets the first photo of the first color of its oldest active product that has one,
  clothes before accessories (`withCollabPhotos` in `collabPhotos.ts`, for all collabs at once). A product without a photo there is skipped.

## Product scripts
- They need `.env`, print the database name first and a summary at the end, and only print without `-- --write`.
  With it: first a backup to `backups/` (not in git), then everything in one transaction.
- `npm run products:clean`: removes the fields from before the colors (`OLD_FIELDS` in `clean.ts`, the only place that names them).
  Stops and lists the products if any product has no colors. Safe to run twice.
- `npm run products:restore -- backups/<folder>`: puts back only the products in the backup (whole products, so also their old stock);
  all others stay and are listed. Refuses a backup of another database. Only before new orders or stock changes.
- Backups from before `products:clean` (`move`, `gender`, `clean`) have products in the old format, with the old fields.
  After restoring one, run `products:clean` again. After restoring any backup, run `reviews:count` (old stars). The `gender` backup also has no "For" field: saving a product on its page sets it.
- **Never restore the `move` backup**: almost all of its products have no colors, so the colors with their current stock would be lost
  and those products couldn't be ordered.

## Who a product is for
- `clothGender` / `accessoryGender`: enum `ProductGender` (MEN, WOMEN, UNISEX). `DEFAULT_GENDER` in `product.enum.ts` is the only place with the
  defaults: clothes MEN, accessories UNISEX. The schemas, the product page and the admin list use it.
- `libs/utils/productGender.ts` is the only place with the rule: `fitsPerson` (men get MEN and UNISEX, women WOMEN and UNISEX, UNISEX or nobody gets all;
  the storefront) and `hasGender` (exact; the admin filter). Both count a product without the field as `DEFAULT_GENDER`.

## Storefront lists and menu
- `GET /product/clothes` and `/accessories`: `for` (`men`, `women`), `sale=true`, `category`, `sort`, `page`, `limit`. `buildCatalogFilter` (`catalogQuery.ts`) lets
  only known values into the query. Unknown ones are ignored, also an unknown category (the whole list). `best-sellers` and `new-drops` also take `for`.
- `GET /product/:id/related`: the same category and only products that fit the same person; a unisex product shows all.
- `GET /product/menu` (`Menu.service.ts`, registered before `/:id`): `{ data: { men, women, accessories, collabs } }`. Men and women are only clothes, unisex included.
  A section is `{ categories, hasSale, product: { _id, name, photo } | null }`, a collab `{ name, slug, photo }` (at most 8, from `getCollections`).
  It loads on every visit: at most 6 queries (one per section, collabs, two for collab photos). Never load whole products there.
- `firstPhotoExpr` (`productPhoto.ts`): the first photo of the first color inside an `aggregate()`.

## Saving a product with its colors (admin)
- `POST /admin/product/:type` creates (201), `POST /admin/product/:type/:id` saves (200); `:type` is `cloth` or `accessory`. The page is described below.
- Multipart: `product` (JSON) and the new files in `photos` (JPG, PNG, WebP, AVIF by content, 5 MB each). In the JSON `new:0` is the first file.
  `{ name, price, discount, category, gender, description, status, collabId | newCollabName, sizeGuide, colors: [{ color, photos, sizes: [{ size, change }] }] }`
- `ProductSaveService` does it once for both types (`productSources.ts` has the differences). `productInput.ts` checks the JSON, `newPhotos.ts` the new photos.
- `change` is added to the stock in the database inside a transaction, never a new number: a payment at the same moment is not lost. Below 0: 400.
- A color or size that isn't sent is removed. An existing photo path must already be in a color of this product.
- Removed photos stay on the disk (old orders show them). Only the new files of a failed save are deleted.
- `discount`, `status`, `gender`, the collab and `sizeGuide` stay when they aren't sent; an empty `collabId` removes the collab, `sizeGuide: null` the own table. All other fields in the JSON are ignored.
- `newCollabName` creates an active collab in the same transaction. A name that exists (upper and lower case are the same) is a 400 and nothing
  is saved: "There is already a collab called Marvel. Please choose it from the list." The existing collab is never used quietly.
- `photoFile.ts` has the file logic for all photos (cleaning: see "Cleaning photos"); a member photo can't be AVIF. `withNewPhotos` (`newPhotos.ts`, also for reviews) writes the new files and
  deletes them again if the save fails.

## Cleaning photos
- `writePhoto` (`photoFile.ts`) is the only way to save a photo. It calls `cleanPhoto` (`cleanPhoto.ts`) first, so no upload can skip it.
  A new upload must use `writePhoto` too, never `fs.writeFile`.
- `cleanPhoto`: the right way up (EXIF orientation), at most 2000 px on the longest side (never bigger than before), colors in sRGB, the same type,
  and no hidden data (GPS, phone, time, color profile). Never add `keepMetadata`, `keepExif` or `withMetadata`: review photos are public.
- An animated photo becomes a still picture (the first one). This is wanted.
- A photo that can't be read, or has more than 64 million pixels (checked before unpacking), is a 400 `PHOTO_UNREADABLE`.
  For a product `writeNewPhoto` (`newPhotos.ts`) puts the color in front.
- Photos of one save are cleaned one after another, and always before the transaction: it is slow work (70 AVIF photos of 12 MP: about 17 seconds).
- Photos from before this step were not changed.

## Product page (admin)
- `GET /admin/product/:type/new` and `GET /admin/product/:type/:id`: one view (`product.ejs`) for both types. An unknown id goes back to the list.
  The lists link to it, see "Product lists (admin)".
- The page gets its data as JSON in `#product-data` (`ProductSaveService.getPage`): the product and all choices with their names, also the sizes
  per category. Never write such lists in the browser scripts.
- Scripts, one job each: `product-state.js` (the edited colors and the request, draws nothing), `product-picker.js` ("Add size...", "Move to..."),
  `product-drop.js` (files dropped on a color box),
  `product-photos.js`, `product-sizes.js`, `product-colors.js` (draws all boxes again after a change), `product-size-guide.js`, `product-page.js` (fields, saving, leaving).
  The HTML of the boxes is in `includes/product-templates.ejs`.
- The backend checks everything; the page shows its message and keeps what was typed.
- `hasChanges` in `product-page.js` decides both the question before leaving and "Nothing to save." (no request). Something that can end without a
  change (a question answered with no, a refused photo) must call `markChanged` itself, see `MARKS_ITSELF`.
- `markChanged` also hides the message, except while Save is off (no answer came). A message about a change must come after `markChanged`.
- Chosen and dropped photos both go through `addFiles` in `product-photos.js`, so the same rules apply.
- While saving, the fields and Save are off: a second request would add the stock twice. For the same reason Save stays off when no answer came
  (`err.noAnswer` of `request.js`), because the product may be saved.
- A color or size that is removed and added again before saving shows its real stock from the database.

## Size guides
- Collection `sizeGuides` (`SizeGuide.model.ts`): one table per `productType`, `category` and `gender` (unique index). A table is
  `{ measurements: [name], rows: [{ size, values }] }`, numbers in cm, `null` for an empty cell, one row per size in enum order.
- The rows are `getGuideSizes` (`sizeGuideTable.ts`): "One size" is a row only if the category has no other size (Bags). Everywhere else the
  size guide leaves it out, also for tables saved before this rule; products can still use the size. The product page gets them as `guideSizes`.
- A product can have its own table in `clothSizeGuide` / `accessorySizeGuide`. It is `select: false`: `find()` leaves it out, an `aggregate()` that
  returns whole products for the storefront needs `WITHOUT_SIZE_GUIDE` (`catalogQuery.ts`). `ProductSaveService.findProduct` loads it.
- `sizeGuideTable.ts` has the schema parts and `toShownTable`, `sizeGuideInput.ts` checks every sent table (1 to 8 measurements, a name once, above 0 with
  at most one decimal, at least one number), `sizeGuidePlace.ts` the address and the names ("Shirts, Men" for the admin, "Shirts for men" for customers).
  `inputChecks.ts` has the small checks shared with `productInput.ts`, `reviewInput.ts` and `messageInput.ts`.
- Page: `GET /admin/size-guide?type=cloth&category=SHIRTS&for=MEN` (`type`, because both types have OTHERS). Unknown values become the first choice.
  `POST /admin/size-guide` creates (201), `POST /admin/size-guide/:id` saves only the table, `POST /admin/size-guide/:id/delete` deletes. A table that exists: 400.
  "Create a table" saves nothing until Save. Two tabs that edit the same table: the last save wins.
- `size-guide-editor.js` with `includes/size-guide-templates` is the only editor, for `size-guides.js` and `product-size-guide.js`.
- A wrong number or name is a 400 with `sizeGuideField: { measurement, size }` (its place in the list; no size = the name). `request.js` puts it on
  the error, and `showWrong` of the editor gives this field `aria-invalid` (red border in `style.css`) until it changes.
- On the product page "Own table" starts as a copy of the category table, with its numbers. Another category keeps the numbers of the sizes that fit;
  if some would be lost it asks first, and "no" puts the old category back.
- `GET /product/:id/size-guide`: the own table, else the one of its category and "for" (missing "for": `DEFAULT_GENDER`), else `data: null`.
  `{ isOwn, title, measurements, rows }`, only rows with a number. No fallback to Unisex. An own table without a fitting size counts as none.
- `GET /product/size-guides` (public, `getAllGuides`): `{ data: [{ type, category, gender, title, measurements, rows }] }`, all category tables for the "Size guide"
  page of the store. `type` is `cloth` or `accessory`. Order: `PRODUCT_TYPES`, the categories in the rules, `ProductGender`. Tables with nothing to show
  are left out, own tables of products are never in it, no tables is `[]`. Both types have OTHERS with the same title: the store separates them by `type`.
  `toShownGuide` cleans a category table and adds its title, for this list and for one product.
- `npm run sizes:start` (`-- --write` to save): creates the start tables for clothes (Men) and shoes (Unisex) in one transaction. A table that exists is
  skipped and never changed, so there is no backup (`{ backup: false }` in `previewOrWrite`, only for a command that just adds). Safe to run twice. The XS row stays empty.

## Colors in orders
- `itemColor` on the order item is optional in the schema: items from before the colors have none.
- Adding to the cart (`findAvailableProduct`): product, then color, then size inside this color. No color sent: the only color, or
  400 "Please choose a color." with several. Unknown color: 400. Same product, color and size raises the quantity. `itemImage` is the first photo of the color.
- `StockService` is the only place that changes stock, once for both product types. `takeStock` is one atomic update with the "enough stock" check
  inside, `returnStock` is the reverse. Both need the caller's transaction. The sold number stays per product.
- Old cart items without a color: on payment `addMissingColors` saves the only color of the product (400 with several colors);
  adding the same product and size gives the old item the color, so there is no second row.
- Admin cancel: stock goes back to the same color and size, without `itemColor` to the first color. A missing color or size is logged and skipped.
- `libs/utils/productFormat.ts` has the texts (`formatColor`, `formatColorAndSize` "Black, M", `formatCategory`, `formatSize`, `formatGender`, `formatStatus`) for the admin pages and the order messages.
  A category name that isn't just its words ("Bottles & shakers") is in `CATEGORY_NAMES`.
- A new clothes size goes into `ClothSize` and `ItemSize`, in the order it is shown. XS is only for clothes.

## Reviews
- Collection `reviews` (`Review.model.ts`), one per member and product (unique index). `reviewInput.ts` has all limits and checks the JSON.
  Color and size are copied from the order item, never from the request; items from before the colors have no color.
- `GET /product/:id/reviews?page=&photos=true` (public): `{ data, total, summary: { average, count, stars } }`, 10 per page. `total` follows the photo filter,
  the summary never does. Only the nick of the member; height and weight are public.
- `GET /member/reviews` (`MyReviews.service.ts`): `{ data: { reviews, toReview } }`. Own hidden reviews are in it with `isHidden`. `toReview` has each delivered product
  once, with the `orderItemId` of the newest order and `order: { _id, date }` (date: `getOrderDate`).
- `POST /member/reviews` (201), `PUT` and `DELETE /member/reviews/:id`. Multipart: `review` (JSON) and at most 3 files in `photos`, `new:0` like on the product page.
  `{ orderItemId, rating, text, height, weight, photos }`. PUT replaces everything: a text, height or weight that isn't sent is removed, but `photos` must be sent (400).
  It never changes `isHidden`, `reviewReply`, color or size.
- Only for an item of the member's own DELIVERED order (else 400; unknown or someone else's: 404). Products in any status can be reviewed.
- A hidden review can't be deleted by the member (400): written again, it would be visible.
- `clothRating` / `clothReviewCount` (and `accessory...`) on the product: average with one decimal and number, 0 and 0 without reviews. Hidden reviews count nowhere.
  Every change of a review, also hiding it in the admin, must go through `ReviewRatingService.changeReviews`: it writes to the product first, so two changes
  at once conflict and one retries, then counts again in the same transaction.
- `npm run reviews:count` (`-- --write` to save, with a backup): sets these fields where they are missing or wrong. Needed once for products from before the reviews.
- Files in `uploads/reviews` are deleted after the transaction (removed photo, deleted review, deleted account). Orders never show them.
- Deleted account: the review stays with its `memberId`, stars and text; photos, height and weight are removed. The API shows "Former customer" when the member is gone.

## Home page (admin)
- `adminHome.controller.ts` and `home.ejs`, one include per section (`home-today`, `-sales`, `-attention`, `-products`). Only for `MemberType.ADMIN`: everyone else
  sees the logged-out page.
- A sale is a PAID or DELIVERED order (`SALE_STATUSES` in `visibleOrders.ts`) on the day it was paid. Every day starts at midnight in Korea: `shopTime.ts` is the only
  place with the time zone. `chartTime.ts` has the times of the chart (`7d`, `30d`, `12m`; today or this month is the last point).
- `AdminSales.service.ts` has all sales numbers. Sales are with shipping (`orderAmount.ts`), best products and categories are without it (`itemPriceAtPurchase`), so they add up to less.
  A product has its name and category of now; a deleted one has the name of its newest order and counts in "Deleted products".
- `AdminAttention.service.ts`: unanswered visible reviews (1 or 2 stars, all others) and low stock of ACTIVE products in two groups, "Almost gone" (1 to 3 left)
  and "Sold out", 3 lines each, then "and 12 more". Above them the new messages (see "Messages"). The numbers of reviews use the query of the list they link to (`reviewList.ts`).
- `GET /admin/home/sales?time=` and `/admin/home/products?time=` send ready texts; another time is a 400. `home.js` loads them separately: old numbers are hidden at
  once and only the answer to the last click is shown. On the page a part that fails is `null` (`orNull`) and says so, the others still show.
- `sales-chart.js` draws with Chart.js from the CDN. A new version needs a new `integrity` hash there. Without Chart.js the numbers still show.
- `orderDateIn` (`orderDate.ts`) filters orders by a period and uses the index; an `$expr` with `ORDER_DATE_EXPR` can't.

## Reviews page (admin)
- `/admin/review/all`: `adminReview.controller.ts`, `AdminReview.service.ts`, `reviews.ejs` with `includes/review-card` (one card per review) and `reviews.js`.
  Address: `search` (product or customer name), `stars` (`1-2`, `3`, `4-5`), `reply` (`none`, `replied`), `status` (`visible`, `hidden`), `page`.
  `REVIEW_FILTERS` in `libs/utils/reviewList.ts` has each choice with its database condition; a new filter goes there.
  Everything shared with the Messages page is in "Lists the admin answers".
- `?memberId=` shows one customer ("Reviews of Mina"); an invalid id is ignored. It is no filter: search, filters, pages and "Clear filters" keep it
  (`hasCustomerListFilters`; `kept` of `list-filters` puts it into the form). Build links with `buildReviewsUrl` / `customerReviewsUrl` in `reviewList.ts`.
- `productStages` and `lookupFields` (`productLookup.ts`) join the product of either type in an `aggregate()`, also for the admin home.
- Shared with the customer page: `includes/review-head` (stars, product, "Black, size L") and `formatVariant` in `productFormat.ts`.
- `POST /admin/review/:id/reply` `{ text }` (1 to 1000 characters), `POST /admin/review/:id/reply/delete`, `POST /admin/review/:id/hidden` `{ isHidden }`
  (a real true or false, else 400). All answer `{ data: { isHidden, reply: { text, date } | null } }`, and only this card is drawn again. Unknown or deleted review: 404.
- The admin can never change or delete the review itself. `updatedAt` stays the customer's last change. The same reply text again keeps `repliedAt`.
- `setHidden` goes through `changeReviews`; a review that already is like this writes nothing. A product that is gone is no error.
- "Hide" has its own question in `reviews.js`; "Remove ...?" of `confirmRemoval` would be wrong, because nothing is removed.
- Without a member: `FORMER_CUSTOMER` (`member.enum.ts`, also in the storefront API) without a link, found only by the product name. Without a product: "Deleted product".
- The photo window (`setUpPhotoWindow` in `reviews.js`) works like `PhotoViewer.tsx` in the storefront: always the same size, after the last photo comes the
  first, arrow keys, and a click outside closes it. Change both together.
- Customer texts and replies are only written escaped (`<%= %>`) or with `textContent`, never as HTML.

## Lists the admin answers (shared by Reviews and Messages)
- `adminList.ts`: `ConditionFilter` (a dropdown with its database conditions), `readCustomerListQuery`, `toListConditions`, `hasCustomerListFilters`,
  `toCustomerListLinks` and `customerListUrl`, all with `?memberId=`.
- `reply.ts`: the schema of an answer, `toReplyText`, `toReply` (the same text again keeps `repliedAt`, so it is no news) and `toShownReply`.
- `customerLookup.ts`: finds customers by name or email (`findCustomerIds`) and adds both to an `aggregate()` (`customerStages`).
- Includes: `list-title`, `customer-name`, `reply-box`, `reply-form`, `reply-actions`. `answer-card.js` (`setUpAnswerCard`) has the requests of a card, the
  locked buttons and the answer field with its counter; `reviews.js` and `messages.js` only add what is different.

## Messages
- Collection `messages` (`Message.model.ts`): from a customer (`memberId`) or a guest (`guestName`, `guestEmail`, `guestOrderNumber`), never both.
  Name and email of a customer are never saved there, always read from the account. So a deleted account needs no work: the text stays, the name is "Former customer".
- `POST /member/messages` `{ topic, text, orderId | name, email, orderNumber }` (201), limits and checks in `messageInput.ts`. Topics: ORDER, PRODUCT, ACCOUNT, OTHER;
  `orderId` and `orderNumber` are only read for ORDER. An order that isn't an own visible order is a 404. Name and email of a logged-in customer are ignored.
- `verifyMemberIfLoggedIn`: no login is a guest, but a login that has ended is a 401. A customer never becomes a guest without knowing it.
- `limitMessages` (`messageLimit.ts`): 5 sent messages per hour per member or guest address, then 429. Refused ones don't count. The counter is in memory: a restart
  sets it to 0, and several server processes would each count alone.
- `TRUSTED_PROXY` in `config.ts` is `loopback`: only Nginx on the same machine may send `X-Forwarded-For`, and it must
  (`proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;`), else all guests count as one. Never `true`: then anyone could send a false address.
- `GET /member/messages?page=`: `{ data, total }`, 10 per page, only messages with the own `memberId`, never a guest's with the same email.
- Admin: `/admin/message/all` (`adminMessage.controller.ts`, `AdminMessage.service.ts`, `messages.ejs`, `message-card`, `messages.js`), address in `messageList.ts`:
  `search` (name, email, text), `status` (`new`, `answered`), `topic`, `memberId`, `page`.
- `POST /admin/message/:id/reply` `{ text }` (1 to 2000), `/reply/delete` (the message is new again), `/answered` `{ isAnswered }`, `/delete`. Unknown: 404.
  `reply` is only for customers with an account, `answered` only for guests and former customers; the other way round is a 400.
- "Answer by email" (`mailLink.ts`): every part is encoded, and the email check lets only one plain address through. The link has at most about 1900 characters,
  because email programs cut off longer ones; the quote is shortened with "...".
- The number in the menu: `loadNewMessages` sets `res.locals.newMessages`, also used by the dashboard. A new route that shows a page uses `showPage` in
  `admin-router.ts`, never only `verifyAdmin`. `null` (`orNull`) means it couldn't be counted: no number, and the page still opens.

## Admin pages: shared parts and themes
- Every page: `includes/header` (head and opening `<body>`), `includes/menu` with `{ current: "orders" }` (marks the page; also the globe container),
  `<main>`, `includes/footer` (footer and the shared scripts), then the page's own scripts, `</body></html>`.
- `includes/page-data` (`id`, `data`) puts the data for the scripts on the page as escaped JSON; `js/template.js` has `copyTemplate` for a `<template>`.
- More includes: `status-banner` (for `showBanner`), `pagination` (`page`, `totalPages`, `previousUrl`, `nextUrl`; for any list).
- Tables: the card around a table has `overflow-x-auto`, never `overflow-hidden`, and cells never use `truncate`: long text wraps, a narrow window scrolls.
- Paging in controllers: `readPaging(req.query)` and `countPages` in `libs/utils/pagination.ts` (10 per page, at most 50).
- Shared browser scripts, loaded by the footer: `banner.js` (`showBanner(message, isError)`, with `{ stays: true }` until the next message;
  `hideBanner()`: a form calls it when something in it changes, so no old error stays), `request.js` (`postJson(url, body)`: returns the JSON
  answer or throws an Error with the text for the banner, "Please log in again." when the session has ended), `postForm(url, formData)`
  (the same with files), `getJson(url)`, `load-script.js` (`loadScript`, for a CDN file that must not hold the page up), `confirm-removal.js`, `theme.js`, `globe.js`, `logout.js`.
- Colors: only the variables of `public/css/style.css`, named by meaning, each with a dark and a light value. Never a fixed color in views, scripts or
  `orderFormat.ts`. Classes: `field` (inputs), `btn-main`, `btn-soft`, `tone-success|error|info|neutral` (banners and labels, with `border`).
  Red text uses `--accent-text`, not `--accent`. Text needs a contrast of 4.5:1 in both themes, also on a selected row.
  Only `globe.js` has its own color numbers, because the globe can't read CSS variables.
- The theme is `data-theme` on `<html>`: dark by default, saved in localStorage (`adminTheme`) and set by a small script in `header.ejs` before the page
  is drawn. `theme.js` switches it and sends the event `themechange`.
- The globe is only decoration. Its two scripts load after the page, and the page must work without them.

## Product lists (admin)
- `/admin/cloth/all` and `/admin/accessory/all`: one route (`/:type/all`, registered last), `adminProduct.controller.ts`, `products.ejs` and
  `AdminProductService.getProducts` for both types. Products in any status. Nothing is edited there, only on the product page.
- Everything is in the address: `search`, `category`, `collab` (id or `none`), `for`, `discount` (`sale`, `none`), `status`, `sort`, `page`.
  `libs/utils/productList.ts` reads it (`readListQuery`) and has the product links; the rest is shared, see "Admin lists: shared parts".
- One aggregation does filters, sort and paging. `_id` is always the last sort key. The price sorts, newest and
  most sold come from `catalogQuery.ts`, shared with the storefront.
- Total stock is the sum of all colors and sizes; without colors 0 ("Sold out"). A product without the "For" field counts as `DEFAULT_GENDER`.
- Likes are counted with a `$lookup`, for the shown products only, or for all when sorting by likes. The storefront API never sends like counts.
- `?back=` on the product page is the query of the list the admin came from. It is read with `readBackQuery`, so it can only lead to a list.
- `libs/utils/productSources.ts` has everything that differs between the types (model, field prefix, folder, names, rules),
  `productPageUrl` and `formatTypeCategory` ("Others (clothes)" in a list with both types).
- Color dots: `color-dot dot-<color>` in `style.css`; a new `ProductColor` needs a class there. Always with the name for screen readers.

## Admin lists: shared parts (products, users, collabs, reviews)
- `libs/utils/adminList.ts`: reads the address (`readStatusListQuery` for a search and a status, `findChoice`), builds every link (`buildUrl`,
  `toListLinks`, `buildUrlWithBack`, `parseBack`), `hasFilters`. Unknown values are ignored. `findPage` in `pagination.ts`: a page past the end
  is the last one, and the controller redirects there.
- `libs/utils/searchText.ts`: `readSearch` and `containsText`. A search is always normal text, never a pattern; also `/product/search` uses it.
- Includes: `list-filters` (search and dropdowns, with `list-filters.js`; `sorts` is optional), `list-count` ("12 users", "Clear filters"),
  `list-empty`, `pagination`, `status-select` (the status dropdown in a row, with `setUpStatusSelects` in `status-select.js`).
- After a status change the row stays until the next load, also when it no longer fits the filter. The lists are sent with `no-store`.
- Users (`MemberService.getUsers`): search in name, email and phone. The typed phone is changed with `normalizePhone` (`libs/utils/phone.ts`, also used
  when a phone is saved), so "+82 10-..." finds "010...". Only the fields in `USER_ROW_FIELDS` are loaded, never the password.
- `?back=` on the customer page works like on the product page.

## Collabs (admin)
- `adminCollab.controller.ts` and `Collab.service.ts` (list, create, status). `checkIsNew` is the only check of a new name
  and slug; the product page uses it too and adds a hint to the message.
- `POST /admin/collab/:id` saves only `isActive`, a real true or false; else 400. Unknown id 404. Other fields are ignored.
- `POST /admin/collab/create` answers with JSON (201). A name that exists (upper and lower case are the same) or a used slug is a 400,
  and the page keeps what was typed.
- An inactive collab is not in `/product/collections` and its page there is a 404. Its products stay on sale: this is wanted.

## Addresses, countries and shipping settings
- `libs/enums/country.enum.ts` is the only country list (`Country`, `COUNTRY_CODES`, `DEFAULT_COUNTRY` = KR); public `GET /settings/countries`.
- `AddressService` checks the complete address with the rules of its country (`toValidAddress`). KR: 5-digit postal code. Others: city required, postal code optional.
  PATCH merges the sent fields with the saved address in a transaction; empty optional fields are removed.
- Old addresses have no country in the database. `withCountry()` returns them as KR; the schema has no default on purpose.
  `memberAddresses` inside the member answers (`/me`, login, profile) is raw, without this.
- Paying copies the address into `orderAddress`. Older orders have no country there, which means KR; the API returns them as saved.
- Settings: `shippingFee` and `freeShippingFrom` are for Korea, `shippingFeeAbroad` (20 when missing) for other countries.
- The shipping fee depends on the delivery country, so it is decided on payment (`getShippingFee`). KR: 0 from `freeShippingFrom`, else `shippingFee`.
  Others: always `shippingFeeAbroad`. Unpaid orders have `orderDelivery` 0; an old cart with a saved fee goes back to 0 when it is loaded.
- `PATCH /member/:id/pay` gets `{ addressId, shippingFee }`. `shippingFee` is the fee the customer saw: only compared with the real fee, never saved.
  Different: 400 "Prices have changed. Please check the new total."; missing or not a JSON number: 400 "Please reload the page and try again."

## Member rules, password and phone
- `libs/utils/memberRules.ts` has the username rule (trimmed, 2 to 20 characters) and the new-password rule (text, at least 8 characters,
  at most 72 bytes, not trimmed, not only spaces). Both signups, the profile and the password change use it. Login never does:
  older members may have a shorter password or name.
- `PATCH /member/password` gets `{ currentPassword, newPassword }` and returns `{ data: { changed: true } }`. A wrong current password is 400, not 401.
  This device stays logged in, all other sessions of the member end (see "Ending logins").
- `memberPhone` is saved without separators: Korean as `010...` (also when sent as `+82 10...`), others as `+998901234567`.

## Member status (admin Users page)
- `MemberStatus` has only ACTIVE and BLOCK. A deleted account is removed from the database, it has no status.
- `POST /admin/user/edit` gets `{ _id, memberStatus }` and saves only `memberStatus`; every other field in the body is ignored.
  `MemberService.updateMemberStatus` checks both values: an invalid id or status is 400.
- It works only for customers. The check (`memberType: USER`) is part of the update itself, so an admin account is a 404 like an unknown id.
- `users.ejs` and the customer page show the backend's error message in the banner. An HTML answer means the admin session has ended ("Please log in again.").

## Customer page (admin)
- `GET /admin/user/:id` (after `/user/all`): one customer (`MemberService.getCustomer`, `memberType: USER` only, loads only the fields it shows).
  An invalid or unknown id, or an admin account, redirects to `/admin/user/all`.
- `loadCustomerSections` in `admin.controller.ts` loads all sections in parallel. `customer.ejs` has one include per section
  (`customer-profile`, `-orders`, `-reviews`, `-messages`, `-addresses`, `-likes`). A new section = one more load there and one include.
- Reviews: the 3 newest (`AdminReviewService.getCustomerReviews`). Number and average are of all reviews, hidden ones too (`getMemberSummary`); on the
  product hidden ones never count. "Answer or hide" jumps to the review in the list (`#review-<id>`).
- Orders: `AdminOrderService.getAllOrders` with a `memberId`, so the same visible orders as the orders page. `getTotalSpent` sums
  `orderTotal + orderDelivery` of PAID and DELIVERED orders. `aggregate()` doesn't cast strings: `memberId` must be an ObjectId there.
- Likes: only products on sale (`LikeService.getLikedProducts`), so the count can be lower than all saved likes.
- `/admin/order/all?memberId=...` filters the list, the button counts and the paging; an invalid id is ignored. A valid id without
  a member shows "Orders of Deleted user". Build links with `ordersPageUrl` / `customerOrdersUrl` in `orderFormat.ts`, they keep the filter.
  With `&orderId=...` it redirects to the page of the customer's list that has this order, where `orders.js` selects it.
- Messages: the 3 newest (`AdminMessageService.getCustomerMessages`); "Answer" jumps to the message in the list (`#message-<id>`).
- `public/js/member-status.js` has the status question and request for both `users.ejs` and `customer.js`.

## Ending logins and deleting the account
- `verifyMember` loads the member from the database on every request (`MemberService.verifyLogin`); `req.member` is always fresh and has no password.
  `GET /member/me` returns it. `req.session.member` can be old: use only its `_id`.
- It ends the session (store + cookie) with a 401 when the member is gone (`NOT_AUTHENTICATED`), BLOCK (`BLOCKED_USER`),
  or the password was changed since this login (`PASSWORD_CHANGED`). A database error is a 500 and logs nobody out. The admin login has none of this.
- `memberPasswordChangedAt` (`select: false`, never in an answer) is compared with `req.session.passwordChangedAt` (ms). Both are missing until the
  first password change. Login takes it from the same read as the hash; signup clears it in the session.
- `DELETE /member/account` gets `{ password }` and returns `{ data: { deleted: true } }` (`Account.service.ts`). Wrong password 400, ADMIN 403, a PAID order 400.
  One transaction deletes the cart with its items, the likes and the member, and cleans the reviews; the photo files go after it. Other orders stay unchanged,
  and the admin orders page shows "Deleted user" for them.
- `payOrder` and saving a review first write to the member (`libs/utils/lockMember.ts`, `$inc: { __v: 1 }`, `updatedAt` unchanged), so paying and deleting at the same moment conflict
  and one retries. Don't remove it: a cart created and paid during the deletion would leave a PAID order without a member,
  and a review saved then would keep its photos.

## My orders (storefront)
- `GET /member/orders?page=&status=` (`OrderHistory.service.ts`): `{ data, total }`, 10 per page, orders with their items. `status` is PAID, DELIVERED or
  CANCELLED; anything else, also an empty one, is a 400. Sorting and paging happen in the database, with `_id` as the last sort key.
- `GET /member/mine` is for the cart and the checkout: it also returns the IN_CART order and refreshes its prices.
- `libs/utils/visibleOrders.ts`: which orders the customer and the admin see (never carts, no CANCELLED orders without `orderPaidAt`) and the statuses to filter by.
- `libs/utils/orderDate.ts`: the date of an order, `orderPaidAt` or else `createdAt`, for a loaded order (`getOrderDate`) and for the database (`ORDER_DATE_EXPR`, `orderDateIn`).
- `attachItems` (`libs/utils/orderItems.ts`) adds the items to a list of orders. Use these three, never a copy.

## News (storefront)
- The store shows a red dot when the shop did something the customer hasn't seen: a new or changed reply to a review or a message, or an order the admin set to
  DELIVERED or CANCELLED. Something the customer does is never news.
- `GET /member/news`: `{ data: { reviews, orders, messages } }`, each true or false. `POST /member/news/seen` `{ page }` (one of these, else 400) saves the server's
  time for this page and returns the same data (`News.service.ts`, `news.controller.ts`).
  `PAGES` in `News.service.ts` has each page with its collection and date field; a new page goes there, with its seen date on the member and an index.
- `orderStatusChangedAt` is written only by `markPaidOrderAs` (admin), in the same update as the status. Orders without it are never news. Reviews use `repliedAt`:
  a deleted reply is no news, the same text again keeps the date. A reply to a hidden review counts, because the customer sees it in My reviews.
- `memberReviewsSeenAt`, `memberOrdersSeenAt` and `memberMessagesSeenAt` are `select: false` and never in an answer. Missing: everything counts as not seen.
  They are saved with `$max` (never an older time) and `timestamps: false`.
- The GET runs on every page load: only `exists()`, each with its own index (`memberId` and the date). Never load lists there.

## Cancelling and deleting unpaid orders
- `cancelOrder` and `deleteOrder` work only on the member's own IN_CART order. That check (`cartFilter`) is part of the update or delete itself,
  never a read before it: otherwise a payment in between would be cancelled or deleted without its stock coming back.
- `deleteOrder` removes the order and its items in one transaction.
- Not IN_CART anymore (also when paid at the same moment): 400 `SOMETHING_WENT_WRONG`, nothing changes. Not the member's order: 404.

## 4. Code style
- Relative imports always end in `.js` (`import Errors from "../libs/Errors.js"`), required by NodeNext.
- Each handler/method is preceded by a banner: `//!----- methodName -----//`. Sections: `//* CLOTHES`, `//* ------- SSR --------`,
  `//* ------- SPA --------`; `//?` for app-level sections in `app.ts`.
- Services: `class XService { private readonly xModel: typeof XModel; constructor() { this.xModel = XModel; } public async ...(): Promise<T> }`, `export default`.
- Controllers: `const xController: T = { name: async (req, res) => { try { console.log("name"); ... } catch (err) { ... } } }`, `export default`.
- Naming: fields prefixed by entity (`clothName`, `accessoryPrice`, `memberNick`, `orderStatus`, `itemSize`); enums in UPPER_CASE string values;
  string ids converted with `shapeIntoMongooseObjectId`. Schemas use `timestamps: true` and an explicit `collection` name.
- Sizes/stock are `variants: [{ size, stock }]` subdocs (`_id: false`).

## 5. Errors
`libs/Errors.ts`: `HttpCode` enum (200, 201, 304, 400, 401, 403, 404, 429, 500), `Message` enum (user-facing strings),
`class Errors extends Error { code; message }` with `Errors.standard = { code: 500, message: SOMETHING_WENT_WRONG }`.
- Services `throw new Errors(HttpCode.X, Message.Y)`. Mongoose `ValidationError` → `HandleMongooseError(err)` rethrows as 400 with joined messages.
- JSON controllers' catch block (repeated verbatim):
  `if (err instanceof Errors) res.status(err.code).json(err); else res.status(Errors.standard.code).json(Errors.standard);`
- SSR form handlers instead send an `alert("${message}")` script and redirect.

## 6. Sessions & auth
- One `MongoStore` (collection `sessions`), same secret; two `session()` middlewares mounted by path:
  `/admin` → cookie `admin.sid`; `/member` → cookie `user.sid`. 6h maxAge, httpOnly, sameSite lax, secure false. `/product` has no session.
- Login/signup store the member in `req.session.member`, then `req.session.save(...)`. Passwords hashed with bcrypt;
  `memberPassword` is `select: false` in schema and blanked (`""`) before returning.
- Admin: `processSignup` forces `MemberType.ADMIN` and fails if an admin already exists (single admin). `/admin/signup` and the "Sign up" links are only there while
  no admin exists (`hasAdmin`, `canSignUpAdmin`). `processLogin` only looks for admin accounts: a customer, also a blocked one, gets the same answer as for a wrong password. `verifyAdmin` requires
  `session.member.memberType === ADMIN`, else alert + redirect to `/admin/login`. Logout = `session.destroy` + redirect.
- Storefront: `signup`/`login` return `{ member }`; `login` rejects BLOCK (403).
  `verifyMember` → 401 if no session, and checks the member in the database (see "Ending logins"). `verifyAdmin` copies `session.member` onto `req.member`.
- Cookie names and options are in `libs/config.ts` (`MEMBER_COOKIE`, `ADMIN_COOKIE`, `SESSION_COOKIE_OPTIONS`); `app.ts` and both logouts use them.
- After a slow request, never call `req.session.save()` directly: it would bring back a session that a logout deleted meanwhile.
  The helpers in `libs/utils/memberSession.ts` check the store first (`savePasswordDate`, `dropEndedSession`); if the session is gone nothing is saved
  and the answer is still 200.
- `res.locals.member` / `res.locals.session` are set for EJS views.

## 7. Commands
- `npm run start:dev` — `tsx watch --env-file=.env src/server.ts` (needs `.env` with PORT, MONGO_URL, SESSION_SECRET).
- `npx tsc --noEmit` — type-check (currently passes). `npm run build` — compile to `dist/`.
- `npm run products:clean|restore`, `npm run reviews:count` and `npm run sizes:start` — scripts. They use the real database of `.env`: the user runs them,
  never run them there yourself.
- `npm start` uses `ts-node`, which is **not installed** (not in package.json). No tests exist.

## 8. Method size
- Each method or function does one job. If it does several, split it into small, clearly named helpers
  (private methods in classes).
- The main method reads like a list of steps — see `payOrder` in `src/models/Order.service.ts`.
- Avoid deep nesting: return or throw early instead.
- Don't split code that is already short and clear just to make more methods.
- Apply this to new and changed code only. Don't refactor other code unless asked.

## 9. API testing
- After adding or changing an API route, test it on a copy of the project with a temporary MongoDB (see "Working rules"),
  never against `http://localhost:3030`: that server uses the real database.
- Test the normal case, invalid input, and the call without login if the route needs one.
- Report a short table: request | expected status | actual status | pass/fail.
- Use test accounts only. Never print passwords, cookies or session IDs.
- For admin routes, sign up a test admin in the temporary database. Never ask the user for their password.

## Inconsistencies found
- Router file names differ: `admin-router.ts`, `member-routers.ts`, `product-routes.ts`; product-routes also has a named export.
- Order routes live on `memberRouter`, so orders are `/member/mine`, `/member/:id`, `/member/:id/pay` (not `/orders/...`), except GET and POST `/member/orders`.
- Banner variants: `//!----- x -----//`, `//! ----- x -----//`, `//! createOrder`; typo `verifAdmin`.
- `login` (storefront) responds 201 CREATED; `verifyMember` sends 401 with `Errors.standard` (500 "Something went wrong") body.
- Order controllers re-check `req.session.member` even though `verifyMember` already ran.
- Update failures use `HttpCode.NOT_MODIFIED` (304), which can't carry a JSON body.
- `Member.model.ts` uses `model()` with untyped `new Schema`; other schemas use `mongoose.model<T>` + `Schema<T>`.
- `product.controller` imports `Product.service.js` twice (unused `ClothService`); unused `ExtendedRequest` imports; unused `AUTH_TIMER`,
  `checkAuthSession` (no route), `LikeModel` (no service/route). `config.ts` has an import after exports.
- `Message.BLOCKED_USER` says "contact the restaurant". README mentions `connect-mongodb-session`, code uses `connect-mongo`.
