const { expect } = require("@playwright/test");
const path = require("path");
const routes = require("../utilities/routes.js");
const sessionDataStorage = require("../utilities/helper/sessionDataStorage");

const PRODUCTS_PAGE_URL = /\/merchants\/inventory\/new-products/;
const PRODUCTS_MENU_HREF = /\/merchants\/inventory\/new-products/;
const SORT_OPTIONS = [
  "Newest first",
  "Oldest first",
  "Name (A → Z)",
  "Name (Z → A)",
  "Category (A → Z)",
  "Category (Z → A)",
];
const TYPE_WARNING =
  /Pick carefully\.\s*Once the product is created, switching between single and variants isn't possible/i;
const LIST_CHROME_LABELS =
  /^(Open list|Close list|Load more|Add photos|Generate|Generate new|Keep current code|Back|Save product|Save changes|Discard changes|More actions|Duplicate Product|Duplicate|B|I|U|Bullet list|Numbered list|Add link|Add vendor|Remove tax|Remove photo|Choose attribute|Add another attribute)$/i;
const SINGLE_PRODUCT_FEATURES = [
  "One UPC & scan codes",
  "One price",
  "Single inventory count",
];
const VARIANT_PRODUCT_FEATURES = [
  "Per-variant UPC",
  "Per-variant price",
  "Per-variant inventory",
];
const ADD_SINGLE_HEADINGS = [
  "Product Information",
  "Photos",
  "Description",
  "Pricing & Inventory",
  "Selling Channels",
  "Product Options",
  "SKU Codes",
  "Vendor Information",
  "Tax Information",
  "Related Products",
];
const OPTIONAL_ADD_SINGLE_HEADINGS = ["Copy to stores"];
const ADD_VARIANT_HEADINGS = [
  "Product Information",
  "Photos",
  "Description",
  "Attributes",
  "Variants",
  "Selling Channels",
  "Tax Information",
  "Related Products",
];
const ADD_VARIANT_LABELS = [
  "Name*",
  "Brand",
  "Tags",
  "Categories*",
  "Attribute",
  "Values",
];
const ADD_VARIANT_PLACEHOLDERS = [
  "Enter product name",
  "Choose a brand",
  "Add a tag",
  "Add a category",
  "e.g. Small, Medium, Large",
  "Search products to add...",
];
const ADD_VARIANT_HEADER_BUTTONS = ["Back", "Save product"];
const PRODUCT_COVER_PHOTO = path.join(
  __dirname,
  "..",
  "testData",
  "product-cover.png",
);
const ADD_SINGLE_LABELS = [
  "Name*",
  "Brand",
  "Tags",
  "Categories*",
  "Unit of measure",
  "Consumer unit",
  "Manufacturer",
  "UPC",
  "Cost",
  "Price",
  "Compare-at price",
  "Margin",
  "Profit",
  "Available to sell",
  "Reorder point",
  "Reorder quantity",
  "Custom Code",
];
const ADD_SINGLE_PLACEHOLDERS = [
  "Enter product name",
  "Choose a brand",
  "Add a tag",
  "Add a category",
  "Choose a unit",
  "1",
  "Choose a manufacturer",
  "Scan or enter UPC",
  "0.00",
  "0.00",
  "0.00",
  "—",
  "—",
  "0",
  "0",
  "0",
  "Enter custom code",
  "Search products to add...",
];
const ADD_SINGLE_HEADER_BUTTONS = ["Back", "Save product"];
const EDIT_SINGLE_HEADER_BUTTONS = ["Back", "Discard changes", "Save changes"];

class Products {
  constructor(page) {
    this.page = page;

    this.pageHeader = page.locator("[data-prod-head]");
    this.productsHeading = this.pageHeader.getByText("Products", {
      exact: true,
    });
    this.loadedCount = this.pageHeader.getByText(/\d+\s+(loaded|items?)/i);
    this.searchBar = page.getByRole("textbox", {
      name: /Search by product name, variant name, UPC, SKU, or custom code/i,
    });
    this.addProductBtn = page.getByRole("button", {
      name: "Add product",
      exact: true,
    });

    this.filtersBar = page.locator("[data-prod-filters]");
    this.categoriesFilter = this.filtersBar.getByRole("button", {
      name: "Categories",
    });
    this.brandsFilter = this.filtersBar.getByRole("button", { name: "Brands" });
    this.tagsFilter = this.filtersBar.getByRole("button", { name: "Tags" });
    this.vendorsFilter = this.filtersBar.getByRole("button", {
      name: "Vendors",
    });
    this.moreFiltersBtn = this.filtersBar.getByRole("button", {
      name: /^More/,
    });
    this.channelsFilter = page.getByRole("button", { name: "Channels" });
    this.noPhotoFilter = page.getByRole("button", {
      name: /no photo/i,
    });
    this.onlineOrderingBtn = this.filtersBar.getByRole("button", {
      name: /Online ordering/i,
    });
    this.sortBtn = this.filtersBar.getByRole("button", { name: /Sort:/i });
    this.sortMenu = page.getByRole("menu");

    this.columnHeader = page.locator("[data-prod-colhead]");
    this.productColumn = this.columnHeader.getByText("Product", {
      exact: true,
    });
    this.availabilityColumn = this.columnHeader.getByText("Availability", {
      exact: true,
    });
    this.priceColumn = this.columnHeader.getByText("Price", { exact: true });

    this.productList = page.locator("[data-prod-list]");
    this.productRows = page.locator("[data-prod-row]");
    this.showActionsBtns = page.getByRole("button", {
      name: /Show actions|Hide actions/i,
    });
    this.editProductAction = page.getByRole("link", {
      name: /Edit product/i,
    });
    this.viewDetailsAction = page.getByRole("button", {
      name: /View details/i,
    });
    this.salesHistoryAction = page.getByRole("button", {
      name: /Sales history/i,
    });
    this.instantPoAction = page.getByRole("button", {
      name: /Instant Purchase Order/i,
    });
    this.stocktakeAction = page.getByRole("button", { name: /Stocktake/i });
    this.deleteItemAction = page.getByRole("button", { name: /Delete item/i });
    this.deleteProductDialogTitle = page.getByText("Delete this product?", {
      exact: true,
    });
    this.deleteProductDialogBody = page.getByText(
      /will be permanently removed from your catalog\. This can't be undone/i,
    );
    this.deleteProductConfirmBtn = page.getByRole("button", {
      name: "Delete product",
      exact: true,
    });
    this.deleteProductCancelBtn = this.deleteProductConfirmBtn
      .locator("xpath=preceding-sibling::button[normalize-space()='Cancel']")
      .or(
        this.deleteProductDialogTitle
          .locator(
            "xpath=ancestor::*[.//button[normalize-space()='Delete product']][1]",
          )
          .getByRole("button", { name: "Cancel", exact: true }),
      );
    this.deleteProductSuccessToast = page.getByText("Deleted Successfully");
    this.rowDeliveryToggle = page.getByRole("button", {
      name: /^Delivery$/i,
    });
    this.rowPickupToggle = page.getByRole("button", { name: /^Pickup$/i });
    this.rowOnlineOrderingHeading = page
      .getByText("Online ordering", { exact: true })
      .and(page.locator("span"));
    this.productDetailsHeading = page.getByText("Product details", {
      exact: true,
    });
    this.discardChangesBtn = page.getByRole("button", {
      name: "Discard changes",
      exact: true,
    });
    this.saveChangesBtn = page.getByRole("button", {
      name: "Save changes",
      exact: true,
    });
    this.emptyStateTitle = page.getByText("Your shelf is empty", {
      exact: true,
    });
    this.emptyStateBody = page.getByText(
      /Add your first product and it will appear here/i,
    );
    this.addFirstProductBtn = page.getByRole("button", {
      name: /Add your first product/i,
    });
    this.addProductTypeDialog = page.getByRole("dialog");
    this.typeStepLabel = this.addProductTypeDialog.getByText(/step 1 of 2/i);
    this.typeTitle = this.addProductTypeDialog.getByText(
      "Choose product type",
      {
        exact: true,
      },
    );
    this.typeSubtitle = this.addProductTypeDialog.getByText(
      /Pick how you.?ll track this product\. This affects how UPCs, prices, and inventory are managed\./i,
    );
    this.closeTypeDialogBtn = this.addProductTypeDialog.getByRole("button", {
      name: "Close",
    });
    this.typeCards = this.addProductTypeDialog.locator("[data-prod-typecard]");
    this.singleProductCard = this.typeCards.filter({
      hasText: "Single product",
    });
    this.variantsProductCard = this.typeCards.filter({
      hasText: "Product with variants",
    });
    this.typeWarning = this.addProductTypeDialog.locator(
      "[data-prod-typenote]",
    );
    this.cancelTypeDialogBtn = this.addProductTypeDialog.getByRole("button", {
      name: "Cancel",
      exact: true,
    });
    this.continueTypeDialogBtn = this.addProductTypeDialog.locator("a").filter({
      hasText: /Continue/i,
    });
    this.productsMenuLink = page.getByRole("link", {
      name: "Products",
      exact: true,
    });
    this.variantsMenuLink = page.getByRole("link", {
      name: "Variants",
      exact: true,
    });

    this.formHead = page.locator("[data-npf-formhead]");
    this.formBody = page.locator("[data-npf-body]");
    this.backBtn = page.getByRole("button", { name: "Back", exact: true });
    this.newProductTitle = page.getByText("New product", { exact: true });
    this.duplicateProductTitle = page.getByText("Duplicate product", {
      exact: true,
    });
    this.singleProductBadge = page.getByText("Single product", { exact: true });
    this.saveProductBtn = page.getByRole("button", {
      name: "Save product",
      exact: true,
    });
    this.duplicateSaveBtn = this.formHead.getByRole("button", {
      name: "Duplicate",
      exact: true,
    });
    this.draftRestoredBanner = page.getByText(/Restored your unsaved draft/i);
    this.startFreshBtn = page.getByRole("button", {
      name: "Start fresh",
      exact: true,
    });
    this.resetDraftConfirmBtn = page.getByRole("button", {
      name: "Reset everything",
      exact: true,
    });
    this.discardAndLeaveBtn = page.getByRole("button", {
      name: "Discard & leave",
      exact: true,
    });
    this.discardConfirmBtn = page.getByRole("button", {
      name: "Discard",
      exact: true,
    });
    this.keepEditingBtn = page.getByRole("button", {
      name: "Keep editing",
      exact: true,
    });
    this.discardChangesDialogTitle = page.getByText("Discard changes?", {
      exact: true,
    });
    this.moreActionsBtn = page.getByRole("button", {
      name: "More actions",
      exact: true,
    });
    this.duplicateProductAction = page
      .getByRole("menuitem", { name: /Duplicate Product/i })
      .or(page.getByRole("link", { name: /Duplicate Product/i }))
      .or(page.getByRole("button", { name: /Duplicate Product/i }));

    this.productInformationHeading = page.getByRole("heading", {
      name: "Product Information",
    });
    this.productNameLabel = page.getByText("Name*", { exact: true });
    this.productNameInput = page.getByPlaceholder("Enter product name");
    this.brandLabel = page.locator("label").filter({ hasText: /^Brand$/ });
    this.brandInput = page.getByPlaceholder("Choose a brand");
    this.brandHelper = page.getByText("One brand per product", { exact: true });
    this.tagsLabel = page.locator("label").filter({ hasText: /^Tags$/ });
    this.tagsInput = page.getByPlaceholder("Add a tag");
    this.categoriesLabel = page.getByText("Categories*", { exact: true });
    this.categoriesInput = page.getByPlaceholder("Add a category");
    this.unitOfMeasureLabel = page.getByText("Unit of measure", {
      exact: true,
    });
    this.unitOfMeasureInput = page.getByPlaceholder("Choose a unit");
    this.unitOfMeasureHelper = page.getByText(
      /How one unit is sold, e\.g\. Each, Pack, Carton/i,
    );
    this.consumerUnitLabel = page.getByText("Consumer unit", { exact: true });
    this.consumerUnitInput = page.getByPlaceholder("1", { exact: true });
    this.consumerUnitHelper = page.getByText(
      /Units inside one sellable pack, e\.g\. 20 for a pack of 20/i,
    );
    this.manufacturerLabel = page.getByText("Manufacturer", { exact: true });
    this.manufacturerInput = page.getByPlaceholder("Choose a manufacturer");
    this.manufacturerHelper = page.getByText(
      /Who makes it; the brand is who sells it/i,
    );

    this.photosHeading = page.getByRole("heading", { name: "Photos" });
    this.photosHelper = page.getByText(
      /Shown on the register and your online storefront\. The first photo is the cover\./i,
    );
    this.addPhotosBtn = page.getByRole("button", { name: "Add photos" });
    this.photoFileInput = this.formBody.locator('input[type="file"]');
    this.removePhotoBtn = this.formBody.getByRole("button", {
      name: "Remove photo",
    });
    this.newPhotoBadge = this.formBody.getByText("NEW", { exact: true });

    this.descriptionHeading = page.getByRole("heading", {
      name: "Description",
    });
    this.onlineOnlyBadge = page.getByText(/online only/i);
    this.descriptionHelper = page.getByText(
      /Shown to customers on your online storefront/i,
    );
    this.descriptionBoldBtn = page.getByRole("button", {
      name: "B",
      exact: true,
    });
    this.descriptionItalicBtn = page.getByRole("button", {
      name: "I",
      exact: true,
    });
    this.descriptionUnderlineBtn = page.getByRole("button", {
      name: "U",
      exact: true,
    });
    this.descriptionCharCount = page.getByText(/0\s*\/\s*2,?000/);
    this.descriptionEditor = this.formBody.locator("[contenteditable='true']");
    this.descriptionPlaceholder = this.formBody.getByText(
      /Tell customers about this product/i,
    );

    this.pricingHeading = page.getByRole("heading", {
      name: "Pricing & Inventory",
    });
    this.upcLabel = page.getByText("UPC", { exact: true });
    this.upcInput = page.getByPlaceholder("Scan or enter UPC");
    this.generateUpcBtn = page
      .getByRole("button", { name: "Generate a unique 12-digit UPC" })
      .or(page.getByRole("button", { name: "Generate", exact: true }));
    this.generateNewUpcBtn = page.getByRole("button", {
      name: "Generate new",
      exact: true,
    });
    this.keepCurrentUpcBtn = page.getByRole("button", {
      name: "Keep current code",
    });
    this.missingUpcPrompt = page.getByText(/item has no UPC code/i);
    this.missingUpcHelper = page.getByText(
      /Every item needs a UPC to be scannable at the register/i,
    );
    this.fillUpcMyselfBtn = page.getByRole("button", {
      name: /I.?ll fill them in/i,
    });
    this.generateAndSaveUpcBtn = page.getByRole("button", {
      name: /Generate & save/i,
    });
    this.costLabel = page.getByText("Cost", { exact: true });
    this.costInput = page.getByPlaceholder("0.00").nth(0);
    // Price is optional now, so the label no longer carries "*".
    this.priceLabel = page.getByText("Price", { exact: true });
    this.priceInput = page.getByPlaceholder("0.00").nth(1);
    this.compareAtLabel = page.getByText("Compare-at price", { exact: true });
    this.compareAtInput = page.getByPlaceholder("0.00").nth(2);
    this.marginLabel = page.getByText("Margin", { exact: true });
    this.profitLabel = page.getByText("Profit", { exact: true });
    this.marginInput = this.formBody.getByPlaceholder("—").nth(0);
    this.profitInput = this.formBody.getByPlaceholder("—").nth(1);
    this.computedHelper = page.getByText("Computed from price and cost");
    this.availableToSellLabel = page.getByText("Available to sell", {
      exact: true,
    });
    this.availableToSellLockedHelper = page.getByText(
      /Locked — adjust via Stocktake or receiving/i,
    );
    this.quantityInputs = page.getByPlaceholder("0", { exact: true });
    this.availableToSellInput = this.quantityInputs.nth(0);
    this.reorderPointLabel = page.getByText("Reorder point", { exact: true });
    this.reorderPointInput = this.quantityInputs.nth(1);
    this.reorderQtyLabel = page.getByText("Reorder quantity", { exact: true });
    this.reorderQtyInput = this.quantityInputs.nth(2);

    this.copyToStoresHeading = page.getByRole("heading", {
      name: "Copy to stores",
    });
    this.copyToStoresHelper = page.getByText(
      /Also create this product in your other linked stores when saving\./i,
    );
    this.selectAllStoresBtn = page.getByRole("button", {
      name: "Select all",
      exact: true,
    });
    this.deselectAllStoresBtn = page.getByRole("button", {
      name: "Deselect all",
      exact: true,
    });

    this.sellingChannelsHeading = page.getByRole("heading", {
      name: "Selling Channels",
    });
    this.sellingChannelsHelper = page.getByText(
      /New products start with delivery and pickup enabled/i,
    );
    this.posChannelBtn = page.getByRole("button", { name: /Point of Sale/i });
    this.deliveryChannelBtn = page.getByRole("button", {
      name: /^Delivery/i,
    });
    this.pickupChannelBtn = page.getByRole("button", { name: /^Pickup/i });

    this.productOptionsHeading = page.getByRole("heading", {
      name: "Product Options",
    });
    this.trackQuantityOption = page.getByRole("button", {
      name: /Track quantity/i,
    });
    this.continueSellingOption = page.getByRole("button", {
      name: /Continue selling when out of stock/i,
    });
    this.checkIdOption = page.getByRole("button", { name: /Check ID/i });
    this.activeOption = page.getByRole("button", { name: /^Active/i });
    this.foodStampableOption = page.getByRole("button", {
      name: /Food Stampable/i,
    });

    this.skuCodesHeading = page.getByRole("heading", { name: "SKU Codes" });
    this.skuCodesHelper = page.getByText(/UPC, EAN, or supplier codes/i);
    this.customCodeLabel = page.getByText("Custom Code", { exact: true });
    this.customCodeInput = page.getByPlaceholder("Enter custom code");
    this.addAnotherCodeBtn = page.getByRole("button", {
      name: /Add another code/i,
    });
    this.skuLimitHelper = page.getByText(/Up to \d+ additional scan codes/i);

    this.vendorInfoHeading = page.getByRole("heading", {
      name: "Vendor Information",
    });
    this.vendorInfoHelper = page.getByText(
      /Assign vendors and their cost per item/i,
    );
    this.vendorAssignAfterCreate = page.getByText(
      /Vendors can be assigned after the product is created/i,
    );
    this.vendorSearchInput = this.formBody.getByPlaceholder(
      /search vendors|choose a vendor|add a vendor/i,
    );
    this.addVendorBtn = this.formBody.getByRole("button", {
      name: /add vendor|assign vendor/i,
    });

    this.taxInfoHeading = page.getByRole("heading", {
      name: "Tax Information",
    });
    this.taxInfoHelper = page.getByText(/Extra taxes applied to this product/i);
    this.addAnotherTaxBtn = page.getByRole("button", {
      name: /Add another tax/i,
    });
    this.removeTaxBtn = this.formBody.getByRole("button", {
      name: /Remove tax/i,
    });
    this.taxNameLabel = page.getByText(/tax name/i);
    this.defaultTaxName = page.getByText("DefaultTax", { exact: true });
    this.taxRateLabel = page.getByText(/tax rate/i);

    this.relatedProductsHeading = page.getByRole("heading", {
      name: "Related Products",
    });
    this.relatedProductsHelper = page.getByText(
      /Suggested alongside this product online/i,
    );
    this.relatedProductsSearch = page.getByPlaceholder(
      "Search products to add...",
    );
    this.nameRequiredError = page.getByText("Title is required");
    this.categoriesRequiredError = page.getByText(
      /Select Category|Category is required|Categories? (is|are) required/i,
    );
    this.priceRequiredError = page.getByText("Price is required");
    this.priceGreaterThanZeroError = page.getByText(
      "Price must be greater than 0",
    );
    this.compareAtLessThanPriceError = page.getByText(
      "Compare Price must be greater than price.",
    );
    this.duplicateNameError = page.getByText(
      /title already exist|product name already exist|name already exist/i,
    );
    this.duplicateUpcError = page.getByText(
      /upc already exist|this upc is already|barcode already exist|this barcode is already used/i,
    );
    this.sameUpcCustomCodeError = page.getByText(
      /used as both UPC and Custom Code|they must be different|already used on this product|this barcode is already used|scan code already|duplicate (scan )?code|already used by another product/i,
    );
    this.duplicateCustomCodeError = page.getByText(
      /custom code already|this custom code is already|already used as a Custom Code|Custom Codes must be unique|scan code already|already used by another product|this barcode is already used/i,
    );

    this.variantsProductBadge = this.formHead.getByText(
      /Product with variants/,
    );
    this.attributesHeading = page.getByRole("heading", {
      name: "Attributes",
      exact: true,
    });
    this.addVariantsBtn = page.getByRole("button", {
      name: "Add variants",
      exact: true,
    });
    this.attributesHelper = page.getByText(
      /Up to 3 attributes \(e\.g\. Size, Flavor\)\. Pick a saved attribute, then add its values/i,
    );
    this.chooseAttributeBtn = page.getByRole("button", {
      name: "Choose attribute",
      exact: true,
    });
    this.fromSavedAttributesHelper = page.getByText(
      "From your saved attributes",
      { exact: true },
    );
    this.attributeValueInput = page.locator(
      'input[placeholder="Add value"], input[placeholder="e.g. Small, Medium, Large"]',
    );
    this.pressEnterValueHelper = page.getByText(
      "Press Enter to add each value",
      { exact: true },
    );
    this.addAnotherAttributeBtn = page.getByRole("button", {
      name: /Add another attribute/i,
    });
    this.variantsHeading = page.getByRole("heading", {
      name: "Variants",
      exact: true,
    });
    this.variantsHelper = page.getByText(
      /combination[s]? generated from your attributes\. Every variant needs a price/i,
    );
    this.variantsEmptyHint = page.getByText(
      /Pick an attribute and add values above to generate variants/i,
    );
    this.variantPriceRequiredError = page.getByText(
      /Price is required|every variant needs a price|Price must be greater than 0/i,
    );
  }

  async verifyProductsPageLoaded() {
    await expect(this.productsHeading).toBeVisible({ timeout: 15_000 });
    await expect(this.loadedCount).toBeVisible({ timeout: 15_000 });
    await expect(this.searchBar).toBeVisible();
  }

  async getDisplayedProductCount() {
    await expect(this.loadedCount).toBeVisible();
    const countText = (await this.loadedCount.textContent())?.trim() ?? "";
    return parseInt(countText.match(/\d+/)?.[0] ?? "0", 10);
  }

  async verifyListApiOnPageLoad() {
    const productApiCount = sessionDataStorage.get("product_APIcount");
    expect(
      productApiCount,
      "Product list API count should be stored on page load",
    ).toBeDefined();
    expect(typeof productApiCount).toBe("number");
    expect(productApiCount).toBeGreaterThanOrEqual(0);

    const categoryApiCount = sessionDataStorage.get("category_APIcount");
    expect(
      categoryApiCount,
      "Category list API count should be stored on page load",
    ).toBeDefined();
    expect(typeof categoryApiCount).toBe("number");
    expect(
      categoryApiCount,
      "Category list should never be empty",
    ).toBeGreaterThan(0);

    const uiCount = await this.getDisplayedProductCount();
    console.log(`UI product loaded count: ${uiCount}`);
    console.log(`API product list count: ${productApiCount}`);
    console.log(`API category list count: ${categoryApiCount}`);
    expect(
      uiCount,
      `UI count (${uiCount}) should match Products_list API count (${productApiCount})`,
    ).toBe(productApiCount);

    if (productApiCount === 0) {
      await expect(this.loadedCount).toHaveText(/^0\s+items?$/i);
      await this.verifyEmptyCatalogState();
    }
  }

  async verifyPageUrl() {
    await expect(this.page).toHaveURL(PRODUCTS_PAGE_URL);
    expect(this.page.url()).toBe(routes.page_URL.products);
  }

  async verifyProductsMenuAndUrl() {
    await expect(this.productsMenuLink).toBeVisible();
    await expect(this.productsMenuLink).toHaveAttribute(
      "href",
      PRODUCTS_MENU_HREF,
    );
    await expect(this.productsMenuLink).toHaveClass(
      /qv-app-sidebar__submenu-link--active/,
    );
    await this.verifyPageUrl();
  }

  async productsHeadingDisplay() {
    await expect(this.productsHeading).toBeVisible();
    await expect(this.productsHeading).toHaveText("Products");
  }

  async loadedCountDisplay() {
    await expect(this.loadedCount).toBeVisible();
    const count = await this.getDisplayedProductCount();
    if (count === 0) {
      await expect(this.loadedCount).toHaveText(/^0\s+items?$/i);
      return;
    }
    await expect(this.loadedCount).toHaveText(/\d+\s+loaded/i);
  }

  async searchBarDisplay() {
    await expect(this.searchBar).toBeVisible();
    await expect(this.searchBar).toHaveAttribute(
      "placeholder",
      /Search by product name, variant name, UPC, SKU, or custom code/i,
    );
  }

  async addProductBtnDisplay() {
    await expect(this.addProductBtn).toBeVisible();
  }

  async filtersDisplay() {
    await expect(this.categoriesFilter).toBeVisible();
    await expect(this.brandsFilter).toBeVisible();
    await expect(this.tagsFilter).toBeVisible();
    await expect(this.vendorsFilter).toBeVisible();

    if (!(await this.channelsFilter.isVisible())) {
      await expect(this.moreFiltersBtn).toBeVisible();
      await this.moreFiltersBtn.click();
    }

    await expect(this.channelsFilter).toBeVisible();
    await expect(this.noPhotoFilter).toBeVisible();
    await this.page.keyboard.press("Escape");
  }

  async onlineOrderingDisplay() {
    await expect(this.onlineOrderingBtn).toBeVisible();
  }

  async sortBtnDisplay() {
    await expect(this.sortBtn).toBeVisible();
    await expect(this.sortBtn).toHaveText(/Sort:/i);
  }

  async sortBtnClick() {
    await this.sortBtn.click();
    await expect(this.sortMenu).toBeVisible();
  }

  async verifySortOptionsDisplay() {
    await this.sortBtnClick();
    for (const option of SORT_OPTIONS) {
      await expect(
        this.sortMenu.getByRole("button", { name: option, exact: true }),
      ).toBeVisible();
    }
    await expect(this.sortMenu.getByRole("button")).toHaveCount(
      SORT_OPTIONS.length,
    );
    await this.page.keyboard.press("Escape");
    await expect(this.sortMenu).toBeHidden();
  }

  async addProductBtnClick() {
    await this.addProductBtn.click();
    await expect(this.addProductTypeDialog).toBeVisible({ timeout: 10_000 });
  }

  async verifyAddProductTypeDialogUI() {
    await expect(this.typeStepLabel).toBeVisible();
    await expect(this.typeTitle).toBeVisible();
    await expect(this.typeSubtitle).toBeVisible();
    await expect(this.closeTypeDialogBtn).toBeVisible();

    await expect(this.typeCards).toHaveCount(2);

    await expect(this.singleProductCard).toBeVisible();
    await expect(this.singleProductCard).toContainText("Single product");
    for (const feature of SINGLE_PRODUCT_FEATURES) {
      await expect(this.singleProductCard).toContainText(feature);
    }

    await expect(this.variantsProductCard).toBeVisible();
    await expect(this.variantsProductCard).toContainText(
      "Product with variants",
    );
    for (const feature of VARIANT_PRODUCT_FEATURES) {
      await expect(this.variantsProductCard).toContainText(feature);
    }

    await expect(this.typeWarning).toBeVisible();
    await expect(this.typeWarning).toContainText(TYPE_WARNING);

    await expect(this.cancelTypeDialogBtn).toBeVisible();
    await this.verifyContinueDisabled();
  }

  async verifyContinueDisabled() {
    await expect(this.continueTypeDialogBtn).toBeVisible();
    await expect(this.continueTypeDialogBtn).toHaveAttribute(
      "aria-disabled",
      "true",
    );
  }

  async verifyContinueEnabled() {
    await expect(this.continueTypeDialogBtn).toBeVisible();
    await expect(this.continueTypeDialogBtn).not.toHaveAttribute(
      "aria-disabled",
      "true",
    );
  }

  async selectSingleProductType() {
    await this.singleProductCard.click();
    await this.verifyContinueEnabled();
    await expect(this.continueTypeDialogBtn).toHaveAttribute(
      "href",
      /type=single/,
    );
  }

  async selectVariantsProductType() {
    await this.variantsProductCard.click();
    await this.verifyContinueEnabled();
    await expect(this.continueTypeDialogBtn).toHaveAttribute(
      "href",
      /type=variants/,
    );
  }

  isTaxListResponse(res) {
    return (
      res.request().method() === "POST" &&
      res.url().includes(routes.API_URL.taxList_URL)
    );
  }

  taxNameFromApiItem(item) {
    if (typeof item === "string") return item.trim();
    return String(
      item?.title ?? item?.tax_name ?? item?.name ?? item?.taxName ?? "",
    ).trim();
  }

  categoryNameFromApiItem(item) {
    if (typeof item === "string") return item.trim();
    if (!item || typeof item !== "object") return "";
    const direct =
      item.title ??
      item.name ??
      item.cat_name ??
      item.category_name ??
      item.category ??
      item.label ??
      item.catName ??
      item.Name ??
      item.Title;
    if (direct) return String(direct).trim();
    const skip = /id|count|merchant|is_|status|token|uuid|date|url|image/i;
    for (const [key, val] of Object.entries(item)) {
      if (
        typeof val === "string" &&
        val.trim() &&
        val.length < 80 &&
        !skip.test(key)
      ) {
        return val.trim();
      }
    }
    return "";
  }

  isDefaultTaxName(name) {
    return String(name).replace(/\s+/g, "").toLowerCase() === "defaulttax";
  }

  assertHttp200(response, apiName = "API") {
    expect(response, `${apiName} response should be received`).toBeTruthy();
    expect(response.status(), `${apiName} should return HTTP 200`).toBe(200);
  }

  async assertHttp200IfReceived(responsePromise, apiName = "API") {
    const response = await responsePromise.catch(() => null);
    if (response) this.assertHttp200(response, apiName);
    return response;
  }

  async assertTaxListApi(response) {
    this.assertHttp200(response, "tax_list");
    const taxBody = await response.json();
    expect(taxBody.status, "tax_list API should succeed").toBeTruthy();
    expect(
      Array.isArray(taxBody.result),
      "tax_list result should be an array",
    ).toBeTruthy();
    expect(
      taxBody.result.length,
      "tax_list should not be empty",
    ).toBeGreaterThan(0);
    const storeTaxes = taxBody.result
      .map((item) => this.taxNameFromApiItem(item))
      .filter(Boolean);
    sessionDataStorage.set("storeTaxes", storeTaxes);
    sessionDataStorage.set("tax_APIcount", taxBody.result.length);
  }

  async continueAddProductType() {
    await this.verifyContinueEnabled();
    await this.continueTypeDialogBtn.click();
    await expect(this.addProductTypeDialog).toBeHidden({ timeout: 10_000 });
  }

  async verifyAddSingleProductUrl() {
    await expect(this.page).toHaveURL(
      /\/merchants\/inventory\/new-products\/add\?type=single/,
    );
  }

  async verifyAddSingleProductHeader() {
    await expect(this.backBtn).toBeVisible();
    await expect(this.newProductTitle).toBeVisible();
    await expect(this.singleProductBadge).toBeVisible();
    await expect(this.saveProductBtn).toBeVisible();
  }

  async verifyProductInformationSection() {
    await expect(this.productInformationHeading).toBeVisible();
    await expect(this.productNameLabel).toBeVisible();
    await expect(this.productNameInput).toBeVisible();
    await expect(this.brandLabel).toBeVisible();
    await expect(this.brandInput).toBeVisible();
    await expect(this.brandHelper).toBeVisible();
    await expect(this.tagsLabel).toBeVisible();
    await expect(this.tagsInput).toBeVisible();
    await expect(this.categoriesLabel).toBeVisible();
    await expect(this.categoriesInput).toBeVisible();
    await expect(this.unitOfMeasureLabel).toBeVisible();
    await expect(this.unitOfMeasureInput).toBeVisible();
    await expect(this.unitOfMeasureHelper).toBeVisible();
    await expect(this.consumerUnitLabel).toBeVisible();
    await expect(this.consumerUnitInput).toBeVisible();
    await expect(this.consumerUnitHelper).toBeVisible();
    await expect(this.manufacturerLabel).toBeVisible();
    await expect(this.manufacturerInput).toBeVisible();
    await expect(this.manufacturerHelper).toBeVisible();
  }

  async verifyPhotosSection() {
    await expect(this.photosHeading).toBeVisible();
    await expect(this.photosHelper).toBeVisible();
    await expect(this.addPhotosBtn).toBeVisible();
  }

  async expectCoverPhotoOnForm() {
    await expect(
      this.removePhotoBtn.first(),
      "Uploaded photo should show a Remove photo control",
    ).toBeVisible({ timeout: 15_000 });
  }

  async confirmPhotoCropIfShown() {
    const cropConfirm = this.page.getByRole("button", {
      name: /^(Apply|Done|Crop|Use (this )?photo)$/i,
    });
    const shown = await cropConfirm
      .first()
      .waitFor({ state: "visible", timeout: 3_000 })
      .then(() => true)
      .catch(() => false);
    if (!shown) return;
    await cropConfirm.first().click();
    await expect(cropConfirm.first()).toBeHidden({ timeout: 10_000 });
  }

  async addCoverPhoto(
    filePath = PRODUCT_COVER_PHOTO,
    { expectNewBadge = true } = {},
  ) {
    if ((await this.photoFileInput.count()) > 0) {
      await this.photoFileInput.first().setInputFiles(filePath);
    } else {
      const [chooser] = await Promise.all([
        this.page.waitForEvent("filechooser", { timeout: 10_000 }),
        this.addPhotosBtn.click(),
      ]);
      await chooser.setFiles(filePath);
    }

    await this.confirmPhotoCropIfShown();
    await this.expectCoverPhotoOnForm();
    if (expectNewBadge) {
      await expect(this.newPhotoBadge.first()).toBeVisible();
    }
  }

  async verifyDescriptionSection() {
    await expect(this.descriptionHeading).toBeVisible();
    await expect(this.onlineOnlyBadge).toBeVisible();
    await expect(this.descriptionHelper).toBeVisible();
    await expect(this.descriptionBoldBtn).toBeVisible();
    await expect(this.descriptionItalicBtn).toBeVisible();
    await expect(this.descriptionUnderlineBtn).toBeVisible();
    await expect(this.descriptionCharCount).toBeVisible();
  }

  async verifyPricingInventorySection() {
    await expect(this.pricingHeading).toBeVisible();
    await expect(this.upcLabel).toBeVisible();
    await expect(this.upcInput).toBeVisible();
    await expect(this.generateUpcBtn).toBeVisible();
    await expect(this.costLabel).toBeVisible();
    await expect(this.priceLabel).toBeVisible();
    await expect(this.compareAtLabel).toBeVisible();
    await expect(this.marginLabel).toBeVisible();
    await expect(this.profitLabel).toBeVisible();
    await expect(this.computedHelper.first()).toBeVisible();
    await expect(this.availableToSellLabel).toBeVisible();
    await expect(this.reorderPointLabel).toBeVisible();
    await expect(this.reorderQtyLabel).toBeVisible();
  }

  getStoreCount() {
    return Number(sessionDataStorage.get("storeCount") ?? 0);
  }

  setStoreCount(count) {
    sessionDataStorage.set("storeCount", Number(count) || 0);
  }

  getCopyToStoresPanel() {
    return this.copyToStoresHeading.locator(
      "xpath=ancestor::*[.//*[starts-with(normalize-space(), 'VIV')]][1]",
    );
  }

  copyToStoreIds() {
    return this.getCopyToStoresPanel().getByText(/^VIV[A-Z0-9]+$/);
  }

  async verifyCopyToStoresSection() {
    const storeCount = this.getStoreCount();
    if (storeCount > 1) {
      const otherStoreCount = storeCount - 1;
      await expect(this.copyToStoresHeading).toBeVisible();
      await expect(this.copyToStoresHelper).toBeVisible();
      await expect(this.selectAllStoresBtn).toBeVisible();
      await expect(this.deselectAllStoresBtn).toHaveCount(0);
      await expect(
        this.copyToStoreIds(),
        `Copy to stores should list ${otherStoreCount} other store(s) when store.length is ${storeCount}`,
      ).toHaveCount(otherStoreCount);
      return;
    }
    await expect(this.copyToStoresHeading).toBeHidden();
    await expect(this.copyToStoresHelper).toBeHidden();
    await expect(this.selectAllStoresBtn).toHaveCount(0);
    await expect(this.deselectAllStoresBtn).toHaveCount(0);
  }

  async selectAllCopyToStores() {
    const storeCount = this.getStoreCount();
    expect(storeCount, "Select all needs more than one store").toBeGreaterThan(
      1,
    );
    const otherStoreCount = storeCount - 1;
    await this.selectAllStoresBtn.click();
    await expect(this.deselectAllStoresBtn).toBeVisible();
    await expect(this.selectAllStoresBtn).toHaveCount(0);
    await expect(
      this.copyToStoreIds(),
      "All other linked stores should stay listed after Select all",
    ).toHaveCount(otherStoreCount);
  }

  async addProductWithCopyToStoresIfMultiStore(product) {
    await this.verifyAddSingleProductUrl();
    await this.verifyCopyToStoresSection();
    if (this.getStoreCount() <= 1) return false;

    await this.selectAllCopyToStores();
    const {
      name,
      category = "Quickadd",
      cost = "10.00",
      price = "20.00",
    } = product;
    await this.fillProductName(name);
    await this.selectCategory(category);
    const upc = await this.generateUpc();
    product.upc = upc;
    await this.fillCost(cost);
    await this.fillPrice(price);

    const addPromise = this.page.waitForResponse(
      (res) =>
        res.request().method() === "POST" &&
        this.isAddProductUrl(res.url()),
      { timeout: 20_000 },
    );
    await this.saveProductClick();
    const addResponse = await addPromise;
    this.assertHttp200(addResponse, "add_product");

    await expect(this.page).not.toHaveURL(/\/new-products\/add/, {
      timeout: 15_000,
    });
    await this.searchListing(name);
    await expect(
      this.getProductRow(name),
      `Product "${name}" should appear in the listing after copy-to-stores save`,
    ).toBeVisible({ timeout: 15_000 });
    return true;
  }

  async expectToggleChecked(locator, shouldBeChecked) {
    const checkMark = locator.locator('svg path[d="M5 12l4 4 10-10"]');
    if (shouldBeChecked) {
      await expect(checkMark).toHaveCount(1);
    } else {
      await expect(checkMark).toHaveCount(0);
    }
  }

  async setToggle(locator, shouldBeChecked) {
    const checkMark = locator.locator('svg path[d="M5 12l4 4 10-10"]');
    const isChecked = (await checkMark.count()) === 1;
    if (isChecked !== shouldBeChecked) {
      await locator.click();
    }
    await this.expectToggleChecked(locator, shouldBeChecked);
  }

  async verifySellingChannelsSection() {
    await expect(this.sellingChannelsHeading).toBeVisible();
    await expect(this.sellingChannelsHelper).toBeVisible();
    await expect(this.posChannelBtn).toBeVisible();
    await expect(this.deliveryChannelBtn).toBeVisible();
    await expect(this.pickupChannelBtn).toBeVisible();
    await this.expectToggleChecked(this.posChannelBtn, true);
    await this.expectToggleChecked(this.deliveryChannelBtn, true);
    await this.expectToggleChecked(this.pickupChannelBtn, true);
  }

  async verifyProductOptionsSection() {
    await expect(this.productOptionsHeading).toBeVisible();
    await expect(this.trackQuantityOption).toBeVisible();
    await expect(this.continueSellingOption).toBeVisible();
    await expect(this.checkIdOption).toBeVisible();
    await expect(this.activeOption).toBeVisible();
    await expect(this.foodStampableOption).toBeVisible();
    await this.expectToggleChecked(this.trackQuantityOption, true);
    await this.expectToggleChecked(this.continueSellingOption, true);
    await this.expectToggleChecked(this.checkIdOption, false);
    await this.expectToggleChecked(this.activeOption, true);
    await this.expectToggleChecked(this.foodStampableOption, false);
  }

  async verifySkuCodesSection() {
    await expect(this.skuCodesHeading).toBeVisible();
    await expect(this.skuCodesHelper).toBeVisible();
    await expect(this.customCodeLabel).toBeVisible();
    await expect(this.customCodeInput).toBeVisible();
    await expect(this.addAnotherCodeBtn).toBeVisible();
    await expect(this.skuLimitHelper).toBeVisible();
  }

  async verifyVendorInformationSection() {
    await expect(this.vendorInfoHeading).toBeVisible();
    await expect(this.vendorInfoHelper).toBeVisible();
    await expect(this.vendorAssignAfterCreate).toBeVisible();
  }

  async verifyTaxInformationSection() {
    await expect(this.taxInfoHeading).toBeVisible();
    await expect(this.taxInfoHelper).toBeVisible();
    await expect(this.addAnotherTaxBtn).toBeVisible();
    await expect(this.taxNameLabel).toBeVisible();
    await expect(this.defaultTaxName).toBeVisible();
    await expect(this.taxRateLabel).toBeVisible();
    const taxSection = this.taxInfoHeading.locator("xpath=ancestor::section");
    await expect(taxSection.getByText(/%/)).toBeVisible();
  }

  async verifyRelatedProductsSection() {
    await expect(this.relatedProductsHeading).toBeVisible();
    await expect(this.relatedProductsHelper).toBeVisible();
    await expect(this.relatedProductsSearch).toBeVisible();
  }

  isProductTitleCheckResponse(res) {
    return res.url().toLowerCase().includes("check_producttitle");
  }

  async fillProductName(name, { assertAvailable = true } = {}) {
    await expect(this.productNameInput).toBeEnabled({ timeout: 15_000 });
    const waitTitleCheck = () =>
      this.page.waitForResponse(
        (res) => this.isProductTitleCheckResponse(res),
        { timeout: 15_000 },
      );

    let titleCheckPromise = waitTitleCheck();
    await this.productNameInput.fill(String(name));
    await expect(this.productNameInput).toHaveValue(String(name));
    await this.productNameInput.blur();
    let titleCheckResponse = await titleCheckPromise.catch(() => null);

    if (!titleCheckResponse) {
      titleCheckPromise = waitTitleCheck();
      await this.productNameInput.click();
      await this.productNameInput.fill("");
      await this.productNameInput.pressSequentially(String(name), {
        delay: 20,
      });
      await this.productNameInput.blur();
      titleCheckResponse = await titleCheckPromise;
    }

    this.assertHttp200(titleCheckResponse, "check_productTitle");
    const titleBody = await titleCheckResponse.json();
    if (assertAvailable) {
      expect(
        titleBody.status,
        "check_productTitle API should succeed when a title is entered",
      ).toBeTruthy();
      expect(titleBody.message).toBe("Success");
    }
    return titleBody;
  }

  async fillPrice(value) {
    await expect(this.priceInput).toBeEnabled({ timeout: 15_000 });
    await this.priceInput.fill(String(value));
  }

  async fillCost(value) {
    await expect(this.costInput).toBeEnabled({ timeout: 15_000 });
    await this.costInput.fill(String(value));
  }

  parseMoney(text) {
    const cleaned = String(text ?? "")
      .replace(/[$,%\s]/g, "")
      .replace(/—/g, "")
      .trim();
    if (!cleaned) return null;
    const n = Number(cleaned);
    return Number.isFinite(n) ? n : null;
  }

  expectedProfit(price, cost) {
    return Number((Number(price) - Number(cost)).toFixed(2));
  }

  expectedMargin(price, cost) {
    const priceNum = Number(price);
    if (!priceNum) return 0;
    return Number((((priceNum - Number(cost)) / priceNum) * 100).toFixed(2));
  }

  async readComputedNumber(input) {
    const fromValue = this.parseMoney(await input.inputValue());
    if (fromValue != null) return fromValue;
    const fromText = this.parseMoney(await input.innerText());
    if (fromText != null) return fromText;
    const fromParent = this.parseMoney(
      await input.locator("xpath=..").innerText(),
    );
    return fromParent;
  }

  async verifyMarginAndProfitComputed(cost, price) {
    const expectedProfit = this.expectedProfit(price, cost);
    const expectedMargin = this.expectedMargin(price, cost);

    await this.priceInput.blur();

    await expect
      .poll(async () => this.readComputedNumber(this.marginInput), {
        timeout: 10_000,
        message: `Margin should be ${expectedMargin}% for cost ${cost} and price ${price}`,
      })
      .toBe(expectedMargin);

    await expect
      .poll(async () => this.readComputedNumber(this.profitInput), {
        timeout: 10_000,
        message: `Profit should be ${expectedProfit} for cost ${cost} and price ${price}`,
      })
      .toBe(expectedProfit);
  }

  async addSingleProductWithRequiredFieldsAndVerifyMarginProfit(product) {
    const {
      name,
      category = "Quickadd",
      cost = "10.00",
      price = "20.00",
    } = product;
    await this.verifyAddSingleProductUrl();
    await this.fillProductName(name);
    for (const cat of product.categories || [category]) {
      await this.selectCategory(cat);
    }
    if (product.brand) await this.selectBrand(product.brand);
    for (const tag of product.tags || []) await this.selectTag(tag);
    const upc = await this.generateUpc();
    product.upc = upc;
    await this.fillCost(cost);
    await this.fillPrice(price);
    await this.compareAtInput.fill("");
    await expect(this.compareAtLessThanPriceError).toHaveCount(0);
    await this.verifyMarginAndProfitComputed(cost, price);

    const addPromise = this.page.waitForResponse(
      (res) =>
        res.request().method() === "POST" &&
        this.isAddProductUrl(res.url()),
      { timeout: 20_000 },
    );

    await this.saveProductClick();
    const addResponse = await addPromise;
    this.assertHttp200(addResponse, "add_product");

    await expect(this.page).not.toHaveURL(/\/new-products\/add/, {
      timeout: 15_000,
    });
    await this.searchListing(name);
    await expect(
      this.productRows.filter({ hasText: name }).first(),
      `Product "${name}" should appear in the listing after save`,
    ).toBeVisible({ timeout: 15_000 });
    sessionDataStorage.set("createdProduct", {
      name,
      category,
      cost: String(cost),
      price: String(price),
      upc,
    });
  }

  async addProductWithSpecialNameAndUpc(product) {
    const {
      name,
      upc,
      category = "Quickadd",
      cost = "10.00",
      price = "20.00",
    } = product;
    expect(upc, "Special UPC is required").toBeTruthy();
    await this.verifyAddSingleProductUrl();
    await this.fillProductName(name);
    await expect(
      this.productNameInput,
      "Product name should keep accepted special characters",
    ).toHaveValue(name);
    await this.selectCategory(category);

    const upcCheckPromise = this.page.waitForResponse(
      (res) =>
        res.request().method() === "POST" &&
        res.url().includes(routes.API_URL.checkUpc),
      { timeout: 15_000 },
    );
    await this.fillUpc(upc);
    await this.upcInput.blur();
    await expect(
      this.upcInput,
      "UPC should keep accepted special characters",
    ).toHaveValue(upc);
    await this.assertHttp200IfReceived(upcCheckPromise, "check_upc");

    await this.fillCost(cost);
    await this.fillPrice(price);

    const addPromise = this.page.waitForResponse(
      (res) =>
        res.request().method() === "POST" &&
        this.isAddProductUrl(res.url()),
      { timeout: 20_000 },
    );
    await this.saveProductClick();
    const addResponse = await addPromise;
    this.assertHttp200(addResponse, "add_product");

    await expect(this.page).not.toHaveURL(/\/new-products\/add/, {
      timeout: 15_000,
    });
    await this.searchListing(name);
    await expect(
      this.getProductRow(name),
      `Product "${name}" should appear in the listing after save`,
    ).toBeVisible({ timeout: 15_000 });
  }

  async addProductWithCoverPhoto(product) {
    const {
      name,
      category = "Quickadd",
      cost = "10.00",
      price = "20.00",
    } = product;
    await this.verifyAddSingleProductUrl();
    await this.fillProductName(name);
    await this.selectCategory(category);
    await this.addCoverPhoto();
    product.hasPhoto = true;
    const upc = await this.generateUpc();
    product.upc = upc;
    await this.fillCost(cost);
    await this.fillPrice(price);

    const addPromise = this.page.waitForResponse(
      (res) =>
        res.request().method() === "POST" &&
        this.isAddProductUrl(res.url()),
      { timeout: 20_000 },
    );
    await this.saveProductClick();
    const addResponse = await addPromise;
    this.assertHttp200(addResponse, "add_product");

    await expect(this.page).not.toHaveURL(/\/new-products\/add/, {
      timeout: 15_000,
    });
    await this.searchListing(name);
    await expect(
      this.getProductRow(name),
      `Product "${name}" should appear in the listing after save`,
    ).toBeVisible({ timeout: 15_000 });
  }

  async readUpcFromFrontend() {
    await expect
      .poll(
        async () => {
          const fromInput = (
            await this.upcInput.inputValue().catch(() => "")
          ).trim();
          if (/^\d{12}$/.test(fromInput)) return fromInput;
          const fromPrompt = await this.missingUpcPrompt
            .locator("xpath=ancestor::*[1]")
            .innerText()
            .catch(() => "");
          const match = fromPrompt.match(/\b\d{12}\b/);
          return match ? match[0] : "";
        },
        {
          timeout: 10_000,
          message: "Generate & save should show a 12-digit UPC on the form",
        },
      )
      .toMatch(/^\d{12}$/);

    const fromInput = (await this.upcInput.inputValue().catch(() => "")).trim();
    if (/^\d{12}$/.test(fromInput)) return fromInput;
    const fromPrompt = await this.missingUpcPrompt
      .locator("xpath=ancestor::*[1]")
      .innerText();
    return fromPrompt.match(/\b\d{12}\b/)[0];
  }

  async addSingleProductWithoutUpcGenerateFromDialog(product) {
    const {
      name,
      category = "Quickadd",
      cost = "10.00",
      price = "20.00",
    } = product;
    await this.verifyAddSingleProductUrl();
    await this.fillProductName(name);
    await this.selectCategory(category);
    await expect(this.upcInput).toHaveValue("");
    await this.fillCost(cost);
    await this.fillPrice(price);
    await this.compareAtInput.fill("");
    await expect(this.compareAtLessThanPriceError).toHaveCount(0);
    await this.verifyMarginAndProfitComputed(cost, price);

    await this.saveProductClick();
    await expect(this.missingUpcPrompt).toBeVisible({ timeout: 10_000 });
    await expect(this.missingUpcHelper).toBeVisible();
    await expect(this.page.getByText(new RegExp(`·\\s*${name}`))).toBeVisible();
    await expect(this.fillUpcMyselfBtn).toBeVisible();
    await expect(this.generateAndSaveUpcBtn).toBeVisible();

    const addPromise = this.page.waitForResponse(
      (res) =>
        res.request().method() === "POST" &&
        this.isAddProductUrl(res.url()),
      { timeout: 25_000 },
    );
    await this.generateAndSaveUpcBtn.click();
    const upc = await this.readUpcFromFrontend();
    product.upc = upc;

    const addResponse = await addPromise;
    this.assertHttp200(addResponse, "add_product");

    await expect(this.missingUpcPrompt).toBeHidden({ timeout: 10_000 });
    await expect(this.page).not.toHaveURL(/\/new-products\/add/, {
      timeout: 15_000,
    });
    await this.searchListing(name);
    await expect(
      this.productRows.filter({ hasText: name }).first(),
      `Product "${name}" should appear in the listing after Generate & save`,
    ).toBeVisible({ timeout: 15_000 });
    sessionDataStorage.set("createdProductWithoutUpc", {
      name,
      category,
      cost: String(cost),
      price: String(price),
      upc,
    });
  }

  async pickFirstOpenListOption(section) {
    const noOptions = this.page.getByText(/^No options$/i);
    const option = section
      ? this.listOptionButtons(section).first()
      : this.page.getByRole("option").filter({ hasText: /\S/ }).first();
    await expect(option.or(noOptions.first())).toBeVisible({ timeout: 10_000 });
    if (await noOptions.first().isVisible()) {
      await this.closeOpenList();
      return "";
    }
    const label = (await option.innerText()).replace(/\s+/g, " ").trim();
    await option.click();
    return label;
  }

  listOptionButtons(section) {
    return section.getByRole("button").filter({ hasText: /\S/ }).filter({
      hasNotText: LIST_CHROME_LABELS,
    });
  }

  getBrandSection() {
    return this.brandLabel.locator("xpath=..");
  }

  getTagsSection() {
    return this.tagsLabel.locator("xpath=..");
  }

  getCategoriesSection() {
    return this.categoriesLabel.locator("xpath=..");
  }

  categoryChipRemoveButtons() {
    return this.getCategoriesSection().getByRole("button", {
      name: "",
      exact: true,
    });
  }

  selectedBrandChip(name) {
    return this.getBrandSection().getByText(name, { exact: true });
  }

  selectedTagChip(name) {
    return this.getTagsSection().getByText(name, { exact: true });
  }

  async readAssignedChip(section) {
    const removeBtn = section.getByRole("button").filter({
      hasNotText: /^(Open list|Close list)$/i,
    });
    if ((await removeBtn.count()) === 0) return "";
    const label = (
      await removeBtn
        .first()
        .locator("xpath=preceding-sibling::*[1]")
        .innerText()
    )
      .replace(/\s+/g, " ")
      .trim();
    return label && !LIST_CHROME_LABELS.test(label) ? label : "";
  }

  async openComboboxList(section, fallbackInput) {
    await this.closeOpenList();
    const openList = section.getByRole("button", { name: "Open list" });
    if (await openList.isVisible()) {
      await openList.click();
    } else {
      await fallbackInput.click();
    }
    await expect(
      section.getByRole("button", { name: "Close list" }),
    ).toBeVisible({ timeout: 10_000 });
  }

  async openBrandList() {
    await this.openComboboxList(this.getBrandSection(), this.brandInput);
  }

  async openTagList() {
    await this.openComboboxList(this.getTagsSection(), this.tagsInput);
  }

  async selectFirstBrand() {
    const existing = await this.readAssignedChip(this.getBrandSection());
    if (existing) return existing;
    await this.openBrandList();
    const label = await this.pickFirstOpenListOption(this.getBrandSection());
    await this.closeOpenList();
    if (!label) return "";
    await expect(this.selectedBrandChip(label)).toBeVisible({ timeout: 8_000 });
    return label;
  }

  async pickBrandOptionNotNamed(excluded) {
    await this.openBrandList();
    return this.pickOpenListOptionNotNamed(excluded, this.getBrandSection());
  }

  brandDropdownOption(brandName) {
    const escaped = brandName.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    return this.listOptionButtons(this.getBrandSection()).filter({
      hasText: new RegExp(`^\\s*${escaped}\\s*$`),
    });
  }

  async selectBrand(brandName) {
    await this.openBrandList();
    await this.brandInput.fill(brandName);
    const option = this.brandDropdownOption(brandName);
    await expect(
      option.first(),
      `Brand "${brandName}" should be listed in the product Brand dropdown`,
    ).toBeVisible({ timeout: 10_000 });
    await option.first().click();
    await this.closeOpenList();
    await expect(this.selectedBrandChip(brandName)).toBeVisible({
      timeout: 8_000,
    });
  }

  async removeBrand(brandName) {
    await this.closeOpenList();
    const chip = this.selectedBrandChip(brandName);
    await expect(chip).toBeVisible({ timeout: 10_000 });
    await chip.locator("xpath=following-sibling::button[1]").click();
    await expect(chip).toHaveCount(0);
    await expect(this.brandInput).toBeVisible();
    await expect(this.brandInput).toHaveValue("");
  }

  async verifyBrandInProductDropdown(brandName, shouldBeListed = true) {
    await this.openBrandList();
    await this.brandInput.fill(brandName);
    const option = this.brandDropdownOption(brandName);
    if (shouldBeListed) {
      await expect(
        option.first(),
        `Brand "${brandName}" should be listed in the product Brand dropdown`,
      ).toBeVisible({ timeout: 10_000 });
    } else {
      // Give the list time to settle so a late option still fails the check.
      await this.page.waitForTimeout(1_500);
      await expect(
        option,
        `Brand "${brandName}" should not be listed in the product Brand dropdown`,
      ).toHaveCount(0);
    }
    await this.brandInput.fill("");
    await this.closeOpenList();
  }

  async changeProductBrand({ name, fromBrand, toBrand }) {
    await this.openEditSingleProduct(name);
    await expect(this.productNameInput).toHaveValue(name, { timeout: 15_000 });
    if (fromBrand) await this.removeBrand(fromBrand);
    if (toBrand) await this.selectBrand(toBrand);
    await this.saveEditedProduct();
  }

  // Categories, Brands, Tags and Vendors filters on the listing share the same menu layout.
  listingFilterConfig(kind) {
    const configs = {
      category: {
        button: this.categoriesFilter,
        label: "Categories",
        menuText: "Select categories to filter products",
        search: "Search all categories...",
      },
      brand: {
        button: this.brandsFilter,
        label: "Brands",
        menuText: "Filter by product brand",
        search: "Search brands...",
      },
      tag: {
        button: this.tagsFilter,
        label: "Tags",
        menuText: "Filter by product tag",
        search: "Search tags...",
      },
      vendor: {
        button: this.vendorsFilter,
        label: "Vendors",
        menuText: "Filter by supplier or distributor",
        search: "Search vendors...",
      },
    };
    return configs[kind];
  }

  getListingFilterMenu(kind) {
    return this.page
      .getByRole("menu")
      .filter({ hasText: this.listingFilterConfig(kind).menuText });
  }

  listingFilterOption(kind, name) {
    return this.getListingFilterMenu(kind).getByRole("option", {
      name,
      exact: true,
    });
  }

  async openListingFilter(kind, searchText) {
    const config = this.listingFilterConfig(kind);
    await config.button.click();
    const menu = this.getListingFilterMenu(kind);
    await expect(menu).toBeVisible({ timeout: 10_000 });
    if (searchText) {
      await menu.getByRole("textbox", { name: config.search }).fill(searchText);
    }
    return menu;
  }

  async closeListingFilter(kind) {
    const menu = this.getListingFilterMenu(kind);
    await menu.getByRole("button", { name: "Cancel", exact: true }).click();
    await expect(menu).toBeHidden({ timeout: 10_000 });
  }

  async verifyInListingFilter(kind, name, shouldBeListed = true) {
    const { label } = this.listingFilterConfig(kind);
    await this.returnToProductsList();
    await this.openListingFilter(kind, name);
    if (shouldBeListed) {
      await expect(
        this.listingFilterOption(kind, name),
        `"${name}" should be listed in the Products ${label} filter`,
      ).toBeVisible({ timeout: 10_000 });
    } else {
      await this.page.waitForTimeout(1_500);
      await expect(
        this.listingFilterOption(kind, name),
        `"${name}" should not be listed in the Products ${label} filter`,
      ).toHaveCount(0);
    }
    await this.closeListingFilter(kind);
  }

  async filterListingBy(kind, name) {
    await this.returnToProductsList();
    await this.searchListing("");
    const menu = await this.openListingFilter(kind, name);
    const option = this.listingFilterOption(kind, name);
    await option.click();
    await expect(option).toHaveAttribute("aria-selected", "true");
    await menu.getByRole("button", { name: "Apply", exact: true }).click();
    await expect(menu).toBeHidden({ timeout: 10_000 });
    await expect(this.listingFilterConfig(kind).button).toContainText(name);
    await this.waitForCatalogIdle();
  }

  async clearListingFilters() {
    const clearAll = this.filtersBar.getByRole("button", { name: "Clear all" });
    if (await clearAll.isVisible().catch(() => false)) {
      await clearAll.click();
    }
    await expect(this.categoriesFilter).toHaveText(/^\s*Categories\s*$/, {
      timeout: 10_000,
    });
    await expect(this.brandsFilter).toHaveText(/^\s*Brands\s*$/);
    await expect(this.tagsFilter).toHaveText(/^\s*Tags\s*$/);
    await expect(this.vendorsFilter).toHaveText(/^\s*Vendors\s*$/);
  }

  async verifyListingFilterShowsProducts(kind, name, productNames) {
    const { label } = this.listingFilterConfig(kind);
    await this.filterListingBy(kind, name);
    for (const productName of productNames) {
      await expect(
        this.getProductRow(productName),
        `${label} filter "${name}" should show product "${productName}"`,
      ).toBeVisible({ timeout: 15_000 });
    }
    await expect(
      this.productRows,
      `${label} filter "${name}" should show only its ${productNames.length} product(s)`,
    ).toHaveCount(productNames.length);
    await this.clearListingFilters();
  }

  async verifyCategoryInListingFilter(categoryName, shouldBeListed = true) {
    await this.verifyInListingFilter("category", categoryName, shouldBeListed);
  }

  async verifyCategoryFilterShowsProducts(categoryName, productNames) {
    await this.verifyListingFilterShowsProducts(
      "category",
      categoryName,
      productNames,
    );
  }

  async verifyBrandInListingFilter(brandName, shouldBeListed = true) {
    await this.verifyInListingFilter("brand", brandName, shouldBeListed);
  }

  async verifyBrandFilterShowsProducts(brandName, productNames) {
    await this.verifyListingFilterShowsProducts("brand", brandName, productNames);
  }

  async verifyTagInListingFilter(tagName, shouldBeListed = true) {
    await this.verifyInListingFilter("tag", tagName, shouldBeListed);
  }

  async verifyTagFilterShowsProducts(tagName, productNames) {
    await this.verifyListingFilterShowsProducts("tag", tagName, productNames);
  }

  async verifyDuplicateKeepsBrand(source) {
    await this.openEditSingleProduct(source.name);
    await this.openDuplicateFromEdit();
    await expect(
      this.selectedBrandChip(source.brand),
      `Duplicate of "${source.name}" should copy brand "${source.brand}"`,
    ).toBeVisible({ timeout: 15_000 });
    await this.verifyDuplicateFormCopiesSourceFields(source);
    await this.returnToProductsList();
  }

  async verifyDuplicateKeepsCategories(source) {
    await this.openEditSingleProduct(source.name);
    await this.openDuplicateFromEdit();
    for (const cat of source.categories) {
      await expect(
        this.selectedCategoryChip(cat),
        `Duplicate of "${source.name}" should copy category "${cat}"`,
      ).toBeVisible({ timeout: 15_000 });
    }
    await this.verifyDuplicateFormCopiesSourceFields(source);
    await this.returnToProductsList();
  }

  // Typing an unknown name also offers a 'Create "name"' button; exact match skips it.
  tagDropdownOption(tagName) {
    const escaped = tagName.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    return this.listOptionButtons(this.getTagsSection()).filter({
      hasText: new RegExp(`^\\s*${escaped}\\s*$`),
    });
  }

  async selectTag(tagName) {
    await this.openTagList();
    await this.tagsInput.fill(tagName);
    const option = this.tagDropdownOption(tagName);
    await expect(
      option.first(),
      `Tag "${tagName}" should be listed in the product Tags dropdown`,
    ).toBeVisible({ timeout: 10_000 });
    await option.first().click();
    // Clear before closing: filling the input re-opens the list.
    if ((await this.tagsInput.inputValue()).trim()) {
      await this.tagsInput.fill("");
    }
    await this.closeOpenList();
    await expect(this.selectedTagChip(tagName)).toBeVisible({
      timeout: 8_000,
    });
  }

  async removeTag(tagName) {
    await this.closeOpenList();
    const chip = this.selectedTagChip(tagName);
    await expect(chip).toBeVisible({ timeout: 10_000 });
    await chip.locator("xpath=following-sibling::button[1]").click();
    await expect(chip).toHaveCount(0);
  }

  async verifyTagInProductDropdown(tagName, shouldBeListed = true) {
    await this.openTagList();
    await this.tagsInput.fill(tagName);
    const option = this.tagDropdownOption(tagName);
    if (shouldBeListed) {
      await expect(
        option.first(),
        `Tag "${tagName}" should be listed in the product Tags dropdown`,
      ).toBeVisible({ timeout: 10_000 });
    } else {
      await this.page.waitForTimeout(1_500);
      await expect(
        option,
        `Tag "${tagName}" should not be listed in the product Tags dropdown`,
      ).toHaveCount(0);
    }
    await this.tagsInput.fill("");
    await this.closeOpenList();
  }

  async changeProductTags({ name, add = [], remove = [] }) {
    await this.openEditSingleProduct(name);
    await expect(this.productNameInput).toHaveValue(name, { timeout: 15_000 });
    for (const tag of remove) await this.removeTag(tag);
    for (const tag of add) await this.selectTag(tag);
    await this.saveEditedProduct();
  }

  async verifyProductTagsOnEditForm({
    name,
    tags = [],
    absentTags = [],
    unchanged,
  }) {
    await this.openEditSingleProduct(name);
    await expect(this.productNameInput).toHaveValue(name, { timeout: 15_000 });
    for (const tag of tags) {
      await expect(
        this.selectedTagChip(tag),
        `Product "${name}" should show tag "${tag}" once on the edit form`,
      ).toHaveCount(1, { timeout: 15_000 });
    }
    for (const tag of absentTags) {
      await expect(
        this.selectedTagChip(tag),
        `Product "${name}" should not show tag "${tag}" on the edit form`,
      ).toHaveCount(0);
    }
    if (tags.length === 0) {
      await expect(
        this.getTagsSection().locator("xpath=.//span[button]"),
        `Product "${name}" should have no tags assigned`,
      ).toHaveCount(0);
    }
    if (unchanged) {
      await this.expectProductFieldsUnchanged(unchanged, { ignore: "tags" });
    }
    await this.returnToProductsList();
  }

  async verifyDuplicateKeepsTags(source) {
    await this.openEditSingleProduct(source.name);
    await this.openDuplicateFromEdit();
    for (const tag of source.tags) {
      await expect(
        this.selectedTagChip(tag),
        `Duplicate of "${source.name}" should copy tag "${tag}"`,
      ).toBeVisible({ timeout: 15_000 });
    }
    await this.verifyDuplicateFormCopiesSourceFields(source);
    await this.returnToProductsList();
  }

  async verifyProductBrandRemovedOnEditForm({ name, removedBrand, unchanged }) {
    await this.openEditSingleProduct(name);
    await expect(this.productNameInput).toHaveValue(name, { timeout: 15_000 });
    await expect(
      this.selectedBrandChip(removedBrand),
      `Product "${name}" should not show deleted brand "${removedBrand}"`,
    ).toHaveCount(0);
    await expect(
      this.brandInput,
      `Product "${name}" should have no brand assigned after brand delete`,
    ).toBeVisible({ timeout: 15_000 });
    await expect(this.brandInput).toHaveValue("");
    if (unchanged) {
      await this.expectProductFieldsUnchanged(unchanged, { ignore: "brand" });
    }
    await this.returnToProductsList();
  }

  async verifyProductBrandOnEditForm({ name, brand, previousBrand, unchanged }) {
    await this.openEditSingleProduct(name);
    await expect(this.productNameInput).toHaveValue(name, { timeout: 15_000 });
    await expect(
      this.selectedBrandChip(brand),
      `Saved product "${name}" should keep brand "${brand}" on the edit form`,
    ).toBeVisible({ timeout: 15_000 });
    if (previousBrand) {
      await expect(
        this.selectedBrandChip(previousBrand),
        `Product "${name}" should no longer show old brand "${previousBrand}"`,
      ).toHaveCount(0);
    }
    if (unchanged) {
      await this.expectProductFieldsUnchanged(unchanged, { ignore: "brand" });
    }
    await this.returnToProductsList();
  }

  async verifyProductDetailsOnEditForm(product) {
    await this.openEditSingleProduct(product.name);
    await this.expectProductFieldsUnchanged(product);
    await this.returnToProductsList();
  }

  // Vendors are assigned on the edit form only. Single products keep them in
  // the Vendor Information section; variants keep them per variant behind the
  // row's "Vendors" tab. Add, remove and preferred save on click; cost per item
  // needs "Save costs".
  async getProductVendorScope(product) {
    await expect(this.productNameInput).toHaveValue(product.name, {
      timeout: 15_000,
    });
    if (!product.variantNames?.length) {
      await expect(this.vendorInfoHeading).toBeVisible({ timeout: 15_000 });
      return this.formBody;
    }
    const combo = product.variantNames[0];
    await this.expandVariantRow(combo);
    const card = this.getVariantCard(combo);
    await card.getByRole("button", { name: "Vendors", exact: true }).click();
    await expect(card.getByRole("button", { name: "Add vendor" })).toBeVisible({
      timeout: 10_000,
    });
    return card;
  }

  productVendorRows(scope) {
    return scope
      .getByRole("button", { name: "Remove vendor" })
      .locator("xpath=..");
  }

  productVendorRow(scope, vendorName) {
    return this.productVendorRows(scope).filter({
      has: this.page.getByText(vendorName, { exact: true }),
    });
  }

  async waitForVendorApi(url, action, label) {
    const responsePromise = this.page.waitForResponse(
      (res) => res.request().method() === "POST" && res.url().includes(url),
      { timeout: 20_000 },
    );
    await action();
    const response = await responsePromise;
    this.assertHttp200(response, label);
    const body = await response.json();
    expect(body.status, `${label} should succeed`).toBeTruthy();
    return body;
  }

  async openVendorPicker(scope, vendorName) {
    await scope.getByRole("button", { name: "Add vendor" }).click();
    const search = scope.getByPlaceholder("Search vendors...");
    await expect(search).toBeVisible({ timeout: 10_000 });
    await search.fill(vendorName);
    return scope.getByRole("button", { name: vendorName, exact: true });
  }

  async assignProductVendor(scope, vendorName) {
    const option = await this.openVendorPicker(scope, vendorName);
    await expect(
      option.first(),
      `Vendor "${vendorName}" should be listed in the product vendor picker`,
    ).toBeVisible({ timeout: 10_000 });
    await this.waitForVendorApi(
      routes.API_URL.assignProductVendor,
      () => option.first().click(),
      "assign_product_vendors",
    );
    await expect(this.productVendorRow(scope, vendorName)).toHaveCount(1, {
      timeout: 10_000,
    });
  }

  async removeProductVendor(scope, vendorName) {
    const row = this.productVendorRow(scope, vendorName);
    await this.waitForVendorApi(
      routes.API_URL.deleteProductVendor,
      () => row.getByRole("button", { name: "Remove vendor" }).click(),
      "delete_product_vendor",
    );
    await expect(row).toHaveCount(0, { timeout: 10_000 });
  }

  async setPreferredProductVendor(scope, vendorName) {
    const preferredBtn = this.productVendorRow(scope, vendorName).getByRole(
      "button",
      { name: "Preferred" },
    );
    await this.waitForVendorApi(
      routes.API_URL.assignPreferredVendor,
      () => preferredBtn.click(),
      "assign_preferred_vendor",
    );
    await expect(preferredBtn).toHaveAttribute("title", "Preferred vendor");
  }

  async setProductVendorCost(scope, vendorName, cost) {
    const input = this.productVendorRow(scope, vendorName).getByRole("textbox");
    await input.fill(String(cost));
    await input.press("Tab");
    const saveCosts = scope.getByRole("button", { name: "Save costs" });
    await expect(saveCosts).toBeEnabled({ timeout: 10_000 });
    await this.waitForVendorApi(
      routes.API_URL.saveProductVendorCosts,
      () => saveCosts.click(),
      "save_vendor_list",
    );
    await expect(saveCosts).toBeHidden({ timeout: 10_000 });
  }

  async changeProductVendors({
    product,
    add = [],
    remove = [],
    preferred,
    costs = {},
  }) {
    await this.openEditSingleProduct(product.name);
    const scope = await this.getProductVendorScope(product);
    for (const vendorName of remove) {
      await this.removeProductVendor(scope, vendorName);
    }
    for (const vendorName of add) {
      await this.assignProductVendor(scope, vendorName);
    }
    if (preferred) await this.setPreferredProductVendor(scope, preferred);
    for (const [vendorName, cost] of Object.entries(costs)) {
      await this.setProductVendorCost(scope, vendorName, cost);
    }
    await this.returnToProductsList();
  }

  // vendors: [{ name, cost?, preferred? }]; cost/preferred are checked only when set.
  async expectProductVendors(scope, product, vendors, absentVendors) {
    const { name } = product;
    for (const vendor of vendors) {
      const row = this.productVendorRow(scope, vendor.name);
      await expect(
        row,
        `Product "${name}" should have vendor "${vendor.name}" once`,
      ).toHaveCount(1, { timeout: 15_000 });
      if (vendor.cost !== undefined) {
        await this.expectInputAmount(
          row.getByRole("textbox"),
          vendor.cost,
          `Vendor "${vendor.name}" on "${name}" should keep cost ${vendor.cost}`,
        );
      }
      if (vendor.preferred !== undefined) {
        await expect(
          row.getByRole("button", { name: "Preferred" }),
          `Vendor "${vendor.name}" on "${name}" preferred should be ${vendor.preferred}`,
        ).toHaveAttribute(
          "title",
          vendor.preferred ? "Preferred vendor" : "Set as preferred",
        );
      }
    }
    for (const vendorName of absentVendors) {
      await expect(
        this.productVendorRow(scope, vendorName),
        `Product "${name}" should not have vendor "${vendorName}"`,
      ).toHaveCount(0);
    }
    await expect(
      this.productVendorRows(scope),
      `Product "${name}" should have only its ${vendors.length} vendor(s)`,
    ).toHaveCount(vendors.length);
    if (vendors.length === 0) {
      await expect(scope.getByText(/No vendors assigned yet/i)).toBeVisible();
    }
  }

  async verifyProductVendorsOnEditForm({
    product,
    vendors = [],
    absentVendors = [],
    unchanged,
  }) {
    await this.openEditSingleProduct(product.name);
    const scope = await this.getProductVendorScope(product);
    await this.expectProductVendors(scope, product, vendors, absentVendors);
    if (unchanged) await this.expectProductFieldsUnchanged(unchanged);
    await this.returnToProductsList();
  }

  // Leaves the product untouched: the picker is left without choosing.
  async verifyVendorInProductPicker(product, vendorName, shouldBeListed = true) {
    await this.openEditSingleProduct(product.name);
    const scope = await this.getProductVendorScope(product);
    const option = await this.openVendorPicker(scope, vendorName);
    if (shouldBeListed) {
      await expect(
        option.first(),
        `Vendor "${vendorName}" should be listed in the product vendor picker`,
      ).toBeVisible({ timeout: 10_000 });
    } else {
      await this.page.waitForTimeout(1_500);
      await expect(
        option,
        `Vendor "${vendorName}" should not be listed in the product vendor picker`,
      ).toHaveCount(0);
    }
    await this.returnToProductsList();
  }

  async verifyVendorInListingFilter(vendorName, shouldBeListed = true) {
    await this.verifyInListingFilter("vendor", vendorName, shouldBeListed);
  }

  async verifyVendorFilterShowsProducts(vendorName, productNames) {
    await this.verifyListingFilterShowsProducts("vendor", vendorName, productNames);
  }

  async verifyDuplicateDoesNotCopyVendors(source) {
    await this.openEditSingleProduct(source.name);
    await this.openDuplicateFromEdit();
    await this.verifyDuplicateFormCopiesSourceFields(source);
    await expect(
      this.productVendorRows(this.formBody),
      `Duplicate of "${source.name}" should not copy vendors`,
    ).toHaveCount(0);
    await this.returnToProductsList();
  }

  async expectInputAmount(input, amount, message) {
    await expect
      .poll(async () => Number((await input.inputValue()).trim()), {
        timeout: 10_000,
        message,
      })
      .toBe(Number(amount));
  }

  // Renaming, merging or deleting a brand/tag must touch only that field, so
  // the rest of the product on the open edit form still matches what was saved.
  async expectProductFieldsUnchanged(product, { ignore } = {}) {
    const { name } = product;
    await expect(this.productNameInput).toHaveValue(name, { timeout: 15_000 });
    const cats =
      Array.isArray(product.categories) && product.categories.length
        ? product.categories
        : [product.category || "Quickadd"];
    for (const cat of cats) {
      await expect(
        this.selectedCategoryChip(cat),
        `Product "${name}" should still have category "${cat}"`,
      ).toBeVisible({ timeout: 15_000 });
    }
    await expect(
      this.categoryChipRemoveButtons(),
      `Product "${name}" should have only its ${cats.length} categor(ies)`,
    ).toHaveCount(cats.length);

    if (ignore !== "brand") {
      if (product.brand) {
        await expect(
          this.selectedBrandChip(product.brand),
          `Product "${name}" should still have brand "${product.brand}"`,
        ).toBeVisible();
      } else {
        await expect(
          this.brandInput,
          `Product "${name}" should still have no brand`,
        ).toHaveValue("");
      }
    }
    if (ignore !== "tags") {
      const tags = product.tags || [];
      for (const tag of tags) {
        await expect(
          this.selectedTagChip(tag),
          `Product "${name}" should still have tag "${tag}"`,
        ).toHaveCount(1);
      }
      await expect(
        this.getTagsSection().locator("xpath=.//span[button]"),
        `Product "${name}" should still have only its ${tags.length} tag(s)`,
      ).toHaveCount(tags.length);
    }

    if (Array.isArray(product.variantNames) && product.variantNames.length) {
      expect(
        await this.readVariantCombinationNames(),
        `Product "${name}" should keep the same variants`,
      ).toEqual(product.variantNames);
      for (const [i, combo] of product.variantNames.entries()) {
        await this.collapseVariantRow(combo);
        const row = this.getVariantRow(combo);
        await this.expectInputAmount(
          row.getByRole("textbox", { name: "Price $" }),
          product.price,
          `Variant "${combo}" of "${name}" should keep price ${product.price}`,
        );
        await this.expectInputAmount(
          row.getByRole("textbox", { name: "Cost $" }),
          product.cost,
          `Variant "${combo}" of "${name}" should keep cost ${product.cost}`,
        );
        if (product.upcs?.[i]) {
          await expect(
            this.getVariantUpcInput(combo),
            `Variant "${combo}" of "${name}" should keep its UPC`,
          ).toHaveValue(product.upcs[i]);
        }
      }
    } else {
      await this.expectInputAmount(
        this.costInput,
        product.cost,
        `Product "${name}" should keep cost ${product.cost}`,
      );
      await this.expectInputAmount(
        this.priceInput,
        product.price,
        `Product "${name}" should keep price ${product.price}`,
      );
      if (product.upc) {
        await expect(
          this.upcInput,
          `Product "${name}" should keep its UPC`,
        ).toHaveValue(product.upc);
      }
    }
  }

  async verifyOnlyOneBrandCanBeAssigned() {
    await this.verifyAddSingleProductUrl();
    await expect(this.brandHelper).toBeVisible();
    await expect(this.brandInput).toBeVisible();
    await expect(this.brandInput).toHaveValue("");

    const first = await this.selectFirstBrand();
    expect(
      first,
      "Store should have at least one brand to assign",
    ).toBeTruthy();
    await this.closeOpenList();
    await expect(this.selectedBrandChip(first)).toBeVisible({
      timeout: 10_000,
    });

    const canAssignAnother = await this.brandInput.isVisible();
    if (!canAssignAnother) {
      await expect(
        this.brandInput,
        "Brand field should not allow adding a second brand while one is assigned",
      ).toBeHidden();
      await expect(this.selectedBrandChip(first)).toBeVisible();
      await expect(this.brandHelper).toBeVisible();
      return;
    }

    const second = await this.pickBrandOptionNotNamed(first);
    await this.closeOpenList();

    if (!second) {
      await expect(this.selectedBrandChip(first)).toBeVisible();
      await expect(this.brandHelper).toBeVisible();
      return;
    }

    await expect(this.selectedBrandChip(second)).toBeVisible({
      timeout: 10_000,
    });
    await expect(
      this.selectedBrandChip(first),
      "A product can have only one brand; selecting another should replace the first",
    ).toHaveCount(0);
    await expect(this.brandHelper).toBeVisible();
  }

  async selectFirstTag() {
    const existing = await this.readAssignedChip(this.getTagsSection());
    if (existing) return existing;
    await this.openTagList();
    const label = await this.pickFirstOpenListOption(this.getTagsSection());
    await this.closeOpenList();
    if (!label) return "";
    await expect(this.selectedTagChip(label)).toBeVisible({ timeout: 8_000 });
    return label;
  }

  async fillDescription(text) {
    const editor = this.descriptionEditor.first();
    if (await editor.count()) {
      await editor.click();
      await editor.fill(text);
      return;
    }
    await this.descriptionPlaceholder.click();
    await this.page.keyboard.type(text);
  }

  async fillDescriptionWithRichText(text) {
    const editor = this.descriptionEditor.first();
    if (await editor.count()) {
      await editor.click();
    } else {
      await this.descriptionPlaceholder.click();
    }
    await this.page.keyboard.type(String(text));
    await this.page.keyboard.press("Control+A");
    await this.descriptionBoldBtn.click();
    await this.descriptionItalicBtn.click();
    await this.descriptionUnderlineBtn.click();
    const formatted = this.descriptionEditor.first();
    await expect(formatted.locator("b, strong").first()).toBeVisible();
    await expect(formatted.locator("i, em").first()).toBeVisible();
    await expect(formatted.locator("u").first()).toBeVisible();
  }

  async pickOpenListOptionNotNamed(excluded, section) {
    const excludedSet = new Set(
      (Array.isArray(excluded) ? excluded : [excluded]).filter(Boolean),
    );
    const isRealOption = (label) =>
      Boolean(label) &&
      !excludedSet.has(label) &&
      !LIST_CHROME_LABELS.test(label);

    const noOptions = this.page.getByText(/^No options$/i);
    const options = section
      ? this.listOptionButtons(section)
      : this.page.getByRole("option").filter({ hasText: /\S/ });
    const appeared = await options
      .first()
      .or(noOptions.first())
      .waitFor({ state: "visible", timeout: 10_000 })
      .then(() => true)
      .catch(() => false);
    if (
      !appeared ||
      (await noOptions
        .first()
        .isVisible()
        .catch(() => false))
    ) {
      await this.closeOpenList();
      return "";
    }
    const count = await options.count();
    for (let i = 0; i < Math.min(count, 25); i++) {
      const option = options.nth(i);
      if (!(await option.isEnabled().catch(() => false))) continue;
      const label = (await option.innerText()).replace(/\s+/g, " ").trim();
      if (isRealOption(label)) {
        await option.click();
        return label;
      }
    }
    await this.closeOpenList();
    return "";
  }

  selectedCategoryChip(name) {
    return this.getCategoriesSection()
      .getByText(name, { exact: true })
      .locator(
        "xpath=self::*[not(self::input or ancestor::button or ancestor::*[@role='button'])]",
      );
  }

  async closeOpenList() {
    const closeList = this.page.getByRole("button", { name: "Close list" });
    for (let i = 0; i < 3; i++) {
      if (!(await closeList.first().isVisible())) break;
      await closeList.first().click();
    }
    await expect(closeList).toHaveCount(0);
  }

  async getFormCategoryNames() {
    const stored = sessionDataStorage.get("formCategoryNames");
    if (Array.isArray(stored) && stored.length) return stored;

    const listPromise = this.page.waitForResponse(
      (res) =>
        res.request().method() === "POST" &&
        res.url().includes(routes.API_URL.formCategoryList_URL),
      { timeout: 15_000 },
    );
    await this.categoriesInput.click();
    const listResponse = await this.assertHttp200IfReceived(
      listPromise,
      "category_list",
    );
    await this.closeOpenList();
    if (!listResponse) return [];
    const body = await listResponse.json();
    const names = (Array.isArray(body?.result) ? body.result : [])
      .map((item) => this.categoryNameFromApiItem(item))
      .filter(Boolean);
    sessionDataStorage.set("formCategoryNames", names);
    return names;
  }

  async selectMultipleCategories(product) {
    const first = product.category || "Quickadd";
    await this.selectCategory(first);
    const names = await this.getFormCategoryNames();
    const second = names.find((name) => name !== first) || "";
    expect(
      second,
      "Store should have at least two categories to assign",
    ).toBeTruthy();
    await this.selectCategory(second);
    await this.closeOpenList();
    product.categories = [first, second];
    await expect(this.selectedCategoryChip(first)).toBeVisible();
    await expect(this.selectedCategoryChip(second)).toBeVisible();
  }

  async selectProductTaxes(product) {
    await expect(this.defaultTaxName).toBeVisible();
    const taxes = ["DefaultTax"];
    const taxCount = Number(sessionDataStorage.get("tax_APIcount") ?? 0);
    const storeTaxes = sessionDataStorage.get("storeTaxes") ?? [];

    if (taxCount <= 1) {
      product.taxes = taxes;
      return;
    }

    await this.addAnotherTaxBtn.click();
    const chooseTax = this.page.getByPlaceholder("Choose a tax");
    const pickerVisible = await chooseTax
      .waitFor({ state: "visible", timeout: 8_000 })
      .then(() => true)
      .catch(() => false);

    if (!pickerVisible) {
      product.taxes = taxes;
      return;
    }

    const extraTax = storeTaxes.find((name) => !this.isDefaultTaxName(name));
    if (extraTax) {
      await chooseTax.fill(extraTax);
    } else {
      await chooseTax.click();
    }

    const taxSection = chooseTax.locator("xpath=../..");
    const label = await this.pickFirstOpenListOption(taxSection);
    if (!label) {
      product.taxes = taxes;
      return;
    }
    const taxName = label.replace(/\s*[\d.]+%\s*$/, "").trim();
    if (
      taxName &&
      !taxes.includes(taxName) &&
      !this.isDefaultTaxName(taxName)
    ) {
      taxes.push(taxName);
      await expect(
        this.formBody.getByText(taxName, { exact: true }).first(),
      ).toBeVisible();
    }
    product.taxes = taxes;
  }

  async removeAllProductTaxes() {
    await expect(this.taxInfoHeading).toBeVisible();
    for (let i = 0; i < 10; i++) {
      if ((await this.removeTaxBtn.count()) === 0) break;
      await this.removeTaxBtn.first().click();
    }
    await expect(this.removeTaxBtn).toHaveCount(0);
    await expect(this.defaultTaxName).toHaveCount(0);
    await expect(this.addAnotherTaxBtn).toBeVisible();
  }

  async addProductWithoutTax(product) {
    const {
      name,
      category = "Quickadd",
      cost = "10.00",
      price = "20.00",
    } = product;
    await this.verifyAddSingleProductUrl();
    await this.fillProductName(name);
    await this.selectCategory(category);
    const upc = await this.generateUpc();
    product.upc = upc;
    await this.fillCost(cost);
    await this.fillPrice(price);
    await this.removeAllProductTaxes();
    product.taxes = [];

    const addPromise = this.page.waitForResponse(
      (res) =>
        res.request().method() === "POST" &&
        this.isAddProductUrl(res.url()),
      { timeout: 20_000 },
    );
    await this.saveProductClick();
    const addResponse = await addPromise;
    this.assertHttp200(addResponse, "add_product");

    await expect(this.page).not.toHaveURL(/\/new-products\/add/, {
      timeout: 15_000,
    });
    await this.searchListing(name);
    await expect(
      this.getProductRow(name),
      `Product "${name}" should appear in the listing after save without tax`,
    ).toBeVisible({ timeout: 15_000 });
  }

  async verifyProductHasNoTaxOnEdit(product) {
    await this.openEditSingleProduct(product.name);
    await this.verifyEditSingleProductUrl();
    await expect(this.taxInfoHeading).toBeVisible();
    await expect(this.removeTaxBtn).toHaveCount(0);
    await expect(this.defaultTaxName).toHaveCount(0);
    await expect(this.addAnotherTaxBtn).toBeVisible();
    await this.returnToProductsList();
  }

  async selectFirstRelatedProduct() {
    const section = this.relatedProductsSearch.locator("xpath=../..");
    const existing = await this.readAssignedChip(section);
    if (existing) return existing;
    await this.relatedProductsSearch.click();
    const closeList = this.page.getByRole("button", { name: "Close list" });
    const opened = await closeList
      .first()
      .waitFor({ state: "visible", timeout: 8_000 })
      .then(() => true)
      .catch(() => false);
    if (!opened) return "";
    const hasOption = await this.listOptionButtons(section)
      .first()
      .waitFor({ state: "visible", timeout: 8_000 })
      .then(() => true)
      .catch(() => false);
    if (!hasOption) {
      await this.closeOpenList();
      return "";
    }
    const label = await this.pickFirstOpenListOption(section);
    await this.closeOpenList();
    if (!label) return "";
    const assigned = await section
      .getByText(label, { exact: true })
      .waitFor({ state: "visible", timeout: 8_000 })
      .then(() => true)
      .catch(() => false);
    return assigned ? label : "";
  }

  async addSingleProductWithAllDetails(product) {
    const {
      name,
      category = "Quickadd",
      cost = "10.00",
      price = "20.00",
      compareAt = "25.00",
      quantity = "5",
      reorderPoint = "2",
      reorderQty = "10",
      description = "Auto full product description",
      customCode,
    } = product;
    await this.verifyAddSingleProductUrl();
    await this.fillProductName(name);
    product.brand = await this.selectFirstBrand();
    product.tag = await this.selectFirstTag();
    await this.selectCategory(category);
    await this.fillDescription(description);
    const upc = await this.generateUpc();
    product.upc = upc;
    await this.fillCost(cost);
    await this.fillPrice(price);
    await this.compareAtInput.fill(String(compareAt));
    await expect(this.compareAtLessThanPriceError).toHaveCount(0);
    await this.verifyMarginAndProfitComputed(cost, price);
    await this.availableToSellInput.fill(String(quantity));
    await this.reorderPointInput.fill(String(reorderPoint));
    await this.reorderQtyInput.fill(String(reorderQty));
    await this.customCodeInput.fill(String(customCode));
    await this.foodStampableOption.click();
    await this.expectToggleChecked(this.foodStampableOption, true);
    product.foodStampable = true;
    await this.selectProductTaxes(product);
    product.relatedProduct = await this.selectFirstRelatedProduct();

    const addPromise = this.page.waitForResponse(
      (res) =>
        res.request().method() === "POST" &&
        this.isAddProductUrl(res.url()),
      { timeout: 20_000 },
    );
    await this.saveProductClick();
    const addResponse = await addPromise;
    this.assertHttp200(addResponse, "add_product");

    await expect(this.page).not.toHaveURL(/\/new-products\/add/, {
      timeout: 15_000,
    });
    await this.searchListing(name);
    await expect(
      this.productRows.filter({ hasText: name }).first(),
      `Product "${name}" should appear in the listing after save`,
    ).toBeVisible({ timeout: 15_000 });
    sessionDataStorage.set("createdFullProduct", { ...product });
  }

  async fillUniqueCustomCodes(count = 10) {
    const stamp = Date.now().toString().slice(-8);
    const codes = Array.from(
      { length: count },
      (_, i) => `C${stamp}${String(i + 1).padStart(2, "0")}`,
    );
    expect(new Set(codes).size, "Custom codes must be unique").toBe(count);

    for (let i = 0; i < codes.length; i++) {
      if (i > 0) {
        await this.addAnotherCodeBtn.click();
      }
      const input = this.customCodeInput.nth(i);
      await expect(input).toBeVisible({ timeout: 10_000 });
      await input.fill(codes[i]);
      await expect(input).toHaveValue(codes[i]);
    }
    await expect(this.customCodeInput).toHaveCount(count);
    return codes;
  }

  async addSingleProductWithTenCustomCodes(product) {
    const {
      name,
      category = "Quickadd",
      cost = "10.00",
      price = "20.00",
    } = product;
    await this.verifyAddSingleProductUrl();
    await this.fillProductName(name);
    await this.selectCategory(category);
    const upc = await this.generateUpc();
    product.upc = upc;
    await this.fillCost(cost);
    await this.fillPrice(price);
    product.customCodes = await this.fillUniqueCustomCodes(10);
    expect(product.customCodes).toHaveLength(10);

    const addPromise = this.page.waitForResponse(
      (res) =>
        res.request().method() === "POST" &&
        this.isAddProductUrl(res.url()),
      { timeout: 20_000 },
    );
    await this.saveProductClick();
    const addResponse = await addPromise;
    this.assertHttp200(addResponse, "add_product");

    await expect(this.page).not.toHaveURL(/\/new-products\/add/, {
      timeout: 15_000,
    });
    await this.searchListing(name);
    await expect(
      this.getProductRow(name),
      `Product "${name}" should appear in the listing after save`,
    ).toBeVisible({ timeout: 15_000 });
  }

  async verifyProductSearchableByEachCustomCode({ name, customCodes }) {
    expect(Array.isArray(customCodes), "customCodes should be an array").toBe(
      true,
    );
    expect(
      customCodes.length,
      "Need at least 10 custom codes",
    ).toBeGreaterThanOrEqual(10);

    for (const code of customCodes) {
      await this.searchListing(String(code));
      await expect(
        this.getProductRow(name),
        `Search by custom code "${code}" should find product "${name}"`,
      ).toBeVisible({ timeout: 15_000 });
      await this.waitForCatalogIdle();
    }
    await this.searchListing("");
  }

  async addInactiveProductWithCostGreaterThanPrice(product) {
    const {
      name,
      category = "Quickadd",
      cost = "20.00",
      price = "10.00",
    } = product;
    expect(
      Number(cost),
      "Cost must be greater than Price for negative margin/profit",
    ).toBeGreaterThan(Number(price));
    await this.verifyAddSingleProductUrl();
    await this.fillProductName(name);
    await this.selectCategory(category);
    const upc = await this.generateUpc();
    product.upc = upc;
    await this.fillCost(cost);
    await this.fillPrice(price);

    const expectedProfit = this.expectedProfit(price, cost);
    const expectedMargin = this.expectedMargin(price, cost);
    expect(
      expectedProfit,
      "Profit should be negative when cost > price",
    ).toBeLessThan(0);
    expect(
      expectedMargin,
      "Margin should be negative when cost > price",
    ).toBeLessThan(0);
    await this.verifyMarginAndProfitComputed(cost, price);

    await this.expectToggleChecked(this.activeOption, true);
    await this.activeOption.click();
    await this.expectToggleChecked(this.activeOption, false);

    const addPromise = this.page.waitForResponse(
      (res) =>
        res.request().method() === "POST" &&
        this.isAddProductUrl(res.url()),
      { timeout: 20_000 },
    );
    await this.saveProductClick();
    const addResponse = await addPromise;
    this.assertHttp200(addResponse, "add_product");

    await expect(this.page).not.toHaveURL(/\/new-products\/add/, {
      timeout: 15_000,
    });
    await this.searchListing(name);
    await expect(
      this.getProductRow(name),
      `Product "${name}" should appear in the listing after save`,
    ).toBeVisible({ timeout: 15_000 });
  }

  async verifyInactiveProductInListing({ name }) {
    const row = await this.searchCreatedProduct(name);
    await expect(row.locator("[data-prod-title]")).toHaveText(name);
    await expect(
      row.getByText(/Inactive/i),
      `Product "${name}" should show Inactive on the listing when Active is unchecked`,
    ).toBeVisible();
  }

  async verifyInactiveProductViewDetails({
    name,
    cost = "20.00",
    price = "10.00",
  }) {
    await this.openRowActions(name);
    await this.viewDetailsAction.first().click();
    await expect(this.productDetailsHeading).toBeVisible({ timeout: 10_000 });
    await expect(this.page).toHaveURL(PRODUCTS_PAGE_URL);

    const details = this.getProductDetailsPanel();
    await expect(details.getByText(name, { exact: true })).toBeVisible();
    const disabledSelected = details
      .getByRole("radio", { name: /^Disabled$/i, checked: true })
      .or(details.getByRole("checkbox", { name: /^Disabled$/i, checked: true }))
      .or(details.getByRole("button", { name: /^Disabled$/i, pressed: true }))
      .or(details.getByText("Disabled", { exact: true }));
    await expect(
      disabledSelected.first(),
      "View details should show Disabled selected when Active is unchecked",
    ).toBeVisible({ timeout: 10_000 });
    await expect(
      details.getByText(
        new RegExp(
          `${this.expectedMargin(price, cost).toFixed(2)}%\\s*margin`,
          "i",
        ),
      ),
    ).toBeVisible();

    await details.getByRole("button", { name: "Close" }).click();
    await expect(this.productDetailsHeading).toBeHidden({ timeout: 10_000 });
  }

  async addOutOfStockProductWithContinueSellingOff(product) {
    const {
      name,
      category = "Quickadd",
      cost = "10.00",
      price = "20.00",
      quantity = "0",
    } = product;
    await this.verifyAddSingleProductUrl();
    await this.fillProductName(name);
    await this.selectCategory(category);
    const upc = await this.generateUpc();
    product.upc = upc;
    await this.fillCost(cost);
    await this.fillPrice(price);
    await this.availableToSellInput.fill(String(quantity));
    await expect(this.availableToSellInput).toHaveValue(String(quantity));

    await this.expectToggleChecked(this.trackQuantityOption, true);
    await this.expectToggleChecked(this.continueSellingOption, true);
    await this.continueSellingOption.click();
    await this.expectToggleChecked(this.continueSellingOption, false);

    const addPromise = this.page.waitForResponse(
      (res) =>
        res.request().method() === "POST" &&
        this.isAddProductUrl(res.url()),
      { timeout: 20_000 },
    );
    await this.saveProductClick();
    const addResponse = await addPromise;
    this.assertHttp200(addResponse, "add_product");

    await expect(this.page).not.toHaveURL(/\/new-products\/add/, {
      timeout: 15_000,
    });
    await this.searchListing(name);
    await expect(
      this.getProductRow(name),
      `Product "${name}" should appear in the listing after save`,
    ).toBeVisible({ timeout: 15_000 });
  }

  async verifyOutOfStockProductInListing({ name }) {
    const row = await this.searchCreatedProduct(name);
    await expect(row.locator("[data-prod-title]")).toHaveText(name);
    await expect(
      row.getByText(/Out of stock/i),
      `Product "${name}" should show Out of stock when quantity is 0 and Continue selling is off`,
    ).toBeVisible();
  }

  async addProductWithQuantity(product) {
    const {
      name,
      category = "Quickadd",
      cost = "10.00",
      price = "20.00",
      quantity = "10",
      reorderPoint,
      reorderQty,
    } = product;
    await this.verifyAddSingleProductUrl();
    await this.fillProductName(name);
    await this.selectCategory(category);
    const upc = await this.generateUpc();
    product.upc = upc;
    await this.fillCost(cost);
    await this.fillPrice(price);
    await this.expectToggleChecked(this.trackQuantityOption, true);
    await this.availableToSellInput.fill(String(quantity));
    await expect(this.availableToSellInput).toHaveValue(String(quantity));
    if (reorderPoint !== undefined) await this.reorderPointInput.fill(String(reorderPoint));
    if (reorderQty !== undefined) await this.reorderQtyInput.fill(String(reorderQty));

    const addPromise = this.page.waitForResponse(
      (res) =>
        res.request().method() === "POST" &&
        this.isAddProductUrl(res.url()),
      { timeout: 20_000 },
    );
    await this.saveProductClick();
    const addResponse = await addPromise;
    this.assertHttp200(addResponse, "add_product");

    await expect(this.page).not.toHaveURL(/\/new-products\/add/, {
      timeout: 15_000,
    });
    await this.searchListing(name);
    await expect(
      this.getProductRow(name),
      `Product "${name}" should appear in the listing after save`,
    ).toBeVisible({ timeout: 15_000 });
  }

  async verifyInStockQuantityOnListing({ name, quantity = "10" }) {
    const row = await this.searchCreatedProduct(name);
    await expect(row.locator("[data-prod-title]")).toHaveText(name);
    await expect(
      row.getByText(`${quantity} in stock`, { exact: true }),
      `Product "${name}" should show ${quantity} in stock on the listing`,
    ).toBeVisible();
  }

  async addProductWithRichDescriptionAndMultipleCategories(product) {
    const {
      name,
      category = "Quickadd",
      cost = "10.00",
      price = "20.00",
      description = "Auto bold italic underline",
    } = product;
    await this.verifyAddSingleProductUrl();
    await this.fillProductName(name);
    await this.selectMultipleCategories(product);
    await this.fillDescriptionWithRichText(description);
    product.descriptionRichText = true;
    const upc = await this.generateUpc();
    product.upc = upc;
    await this.fillCost(cost);
    await this.fillPrice(price);

    const addPromise = this.page.waitForResponse(
      (res) =>
        res.request().method() === "POST" &&
        this.isAddProductUrl(res.url()),
      { timeout: 20_000 },
    );
    await this.saveProductClick();
    const addResponse = await addPromise;
    this.assertHttp200(addResponse, "add_product");

    await expect(this.page).not.toHaveURL(/\/new-products\/add/, {
      timeout: 15_000,
    });
    await this.searchListing(name);
    await expect(
      this.getProductRow(name),
      `Product "${name}" should appear in the listing after save`,
    ).toBeVisible({ timeout: 15_000 });
  }

  formatPrice(value) {
    return `$${Number(value).toFixed(2)}`;
  }

  getProductRow(name) {
    return this.productRows.filter({ hasText: name }).first();
  }

  async waitForCatalogIdle() {
    await expect(this.page.getByText(/Loading your catalog/i)).toHaveCount(0, {
      timeout: 15_000,
    });
  }

  isProductListResponse(res) {
    return (
      res.request().method() === "POST" &&
      res.url().includes(routes.API_URL.productList_URL)
    );
  }

  async searchListing(text) {
    const value = String(text);
    const current = await this.searchBar.inputValue();
    if (current === value) {
      await this.waitForCatalogIdle();
      return null;
    }
    const [listResponse] = await Promise.all([
      this.page.waitForResponse((res) => this.isProductListResponse(res), {
        timeout: 15_000,
      }),
      this.searchBar.fill(value),
    ]);
    expect(
      listResponse.status(),
      "Products_list (search) should return HTTP 200",
    ).toBe(200);
    return listResponse;
  }

  async searchCreatedProduct(name) {
    await this.returnToProductsList();
    await this.searchListing(name);
    await expect(this.getProductRow(name)).toBeVisible({ timeout: 15_000 });
    await this.waitForCatalogIdle();
    return this.getProductRow(name);
  }

  getRowActionsToggle(row) {
    return row.getByRole("button", { name: /Show actions|Hide actions/i });
  }

  async openRowActionsMenu(row) {
    await this.waitForCatalogIdle();
    if (!(await this.editProductAction.first().isVisible())) {
      await this.getRowActionsToggle(row).click({ force: true });
    }
    await expect(this.editProductAction.first()).toBeVisible({
      timeout: 3_000,
    });
  }

  async openRowActions(name) {
    const row = await this.searchCreatedProduct(name);
    await expect(async () => {
      await this.openRowActionsMenu(row);
    }).toPass({ timeout: 15_000 });
    return row;
  }

  async expectRowActionsMenuVisible() {
    await expect(this.editProductAction.first()).toBeVisible({
      timeout: 2_000,
    });
    await expect(this.page.getByText("Open the full product form")).toBeVisible(
      {
        timeout: 2_000,
      },
    );
    await expect(this.viewDetailsAction.first()).toBeVisible({
      timeout: 2_000,
    });
    await expect(this.page.getByText("Quick Look, Sales and Settings")).toBeVisible(
      {
        timeout: 2_000,
      },
    );
    await expect(this.salesHistoryAction.first()).toBeVisible({
      timeout: 2_000,
    });
    await expect(this.instantPoAction.first()).toBeVisible({ timeout: 2_000 });
    await expect(this.stocktakeAction.first()).toBeVisible({ timeout: 2_000 });
    await expect(this.deleteItemAction.first()).toBeVisible({ timeout: 2_000 });
    await expect(this.rowOnlineOrderingHeading).toBeVisible({ timeout: 2_000 });
    await expect(this.rowDeliveryToggle).toBeVisible({ timeout: 2_000 });
    await expect(this.rowPickupToggle).toBeVisible({ timeout: 2_000 });
  }

  // add_product is served from api-ci or from api-node under /ci/.
  isAddProductUrl(url) {
    return url.endsWith("/Product_api_react/add_product");
  }

  // delete_product is served from api-ci or from api-node under /ci/.
  isDeleteProductResponse(res) {
    return (
      res.request().method() === "POST" &&
      res.url().endsWith("/Product_api_react/delete_product")
    );
  }

  async openDeleteProductDialog(name) {
    await this.openRowActions(name);
    await this.deleteItemAction.first().click();
    await expect(this.deleteProductDialogTitle).toBeVisible({
      timeout: 10_000,
    });
    await expect(this.deleteProductDialogBody).toBeVisible();
    await expect(
      this.page.getByText(
        `${name} will be permanently removed from your catalog. This can't be undone.`,
      ),
    ).toBeVisible();
    await expect(this.deleteProductCancelBtn).toBeVisible();
    await expect(this.deleteProductConfirmBtn).toBeVisible();
  }

  async cancelDeleteProduct(name) {
    await this.openDeleteProductDialog(name);
    await this.deleteProductCancelBtn.click();
    await expect(this.deleteProductDialogTitle).toBeHidden({ timeout: 10_000 });
    await expect(this.deleteProductConfirmBtn).toHaveCount(0);
    await expect(
      this.getProductRow(name),
      `Product "${name}" should remain after canceling delete`,
    ).toBeVisible();
  }

  async deleteProductFromRowActions(name) {
    await this.openDeleteProductDialog(name);
    const deletePromise = this.page.waitForResponse(
      (res) => this.isDeleteProductResponse(res),
      { timeout: 20_000 },
    );
    const listPromise = this.page.waitForResponse(
      (res) => this.isProductListResponse(res),
      { timeout: 20_000 },
    );
    await this.deleteProductConfirmBtn.click();
    const deleteResponse = await deletePromise;
    this.assertHttp200(deleteResponse, "delete_product");
    const deleteBody = await deleteResponse.json().catch(() => ({}));
    expect(
      deleteBody.status,
      "delete_product should succeed",
    ).toBeTruthy();
    // Check the toast before waiting on the list refetch, which may never come
    // and would outlast the toast.
    await expect(this.deleteProductDialogTitle).toBeHidden({ timeout: 15_000 });
    await expect(this.deleteProductSuccessToast.first()).toBeVisible({
      timeout: 10_000,
    });
    await this.assertHttp200IfReceived(listPromise, "Products_list");
    await this.searchListing(name);
    await expect(
      this.productRows.filter({ hasText: name }),
      `Deleted product "${name}" should not appear in the listing`,
    ).toHaveCount(0);
  }

  async verifyCreatedProductInListing({
    name,
    category = "Quickadd",
    categories,
    price = "20.00",
    upc,
    quantity,
    hasPhoto = false,
    delivery = true,
    pickup = true,
  }) {
    const row = await this.searchCreatedProduct(name);
    await expect(row.locator("[data-prod-title]")).toHaveText(name);
    const cats =
      Array.isArray(categories) && categories.length ? categories : [category];
    for (const cat of cats) {
      await expect(row).toContainText(cat);
    }
    if (upc) {
      await expect(row).toContainText(upc);
    }
    if (hasPhoto) {
      await expect(
        row.locator("img").first(),
        `Product "${name}" should show a cover photo on the listing`,
      ).toBeVisible();
    }
    await expect(row.locator("[data-prod-price]")).toContainText(
      this.formatPrice(price),
    );
    await expect(
      row.getByLabel(delivery ? /Delivery on/i : /Delivery off/i),
    ).toBeVisible();
    await expect(
      row.getByLabel(pickup ? /Pickup on/i : /Pickup off/i),
    ).toBeVisible();
    const stockPattern = quantity
      ? new RegExp(
          `Low\\s*·\\s*${quantity}|${quantity} in stock|\\d+ in stock`,
          "i",
        )
      : /Low\s*·\s*0|0 in stock|Out of stock|\d+ in stock/i;
    await expect(row.getByText(stockPattern)).toBeVisible();
    await expect(this.getRowActionsToggle(row)).toBeVisible();

    await expect(async () => {
      await this.openRowActionsMenu(row);
      await this.expectRowActionsMenuVisible();
    }).toPass({ timeout: 20_000 });
    await this.page.keyboard.press("Escape");
  }

  getProductDetailsPanel() {
    return this.productDetailsHeading.locator(
      "xpath=ancestor::*[.//*[normalize-space()='Category']][1]",
    );
  }

  async verifyCreatedProductViewDetails({
    name,
    category = "Quickadd",
    categories,
    cost = "10.00",
    price = "20.00",
    upc,
    description,
    customCode,
    quantity,
    reorderPoint,
    reorderQty,
    hasPhoto = false,
  }) {
    await this.waitForCatalogIdle();
    await expect(async () => {
      const categoryVisible = await this.page
        .getByText("Category", { exact: true })
        .isVisible()
        .catch(() => false);
      if (
        categoryVisible &&
        (await this.productDetailsHeading.isVisible().catch(() => false))
      ) {
        return;
      }
      if (
        !(await this.viewDetailsAction
          .first()
          .isVisible()
          .catch(() => false))
      ) {
        await this.openRowActions(name);
      }
      const productDataPromise = this.page
        .waitForResponse(
          (res) =>
            res.request().method() === "POST" &&
            res.url().includes(routes.API_URL.getProductDataById),
          { timeout: 8_000 },
        )
        .catch(() => null);
      await this.viewDetailsAction.first().click();
      const productDataResponse = await productDataPromise;
      if (productDataResponse) {
        this.assertHttp200(productDataResponse, "get_productdata_ById");
      }
      await expect(this.productDetailsHeading).toBeVisible({ timeout: 8_000 });
      await expect(
        this.page.getByText("Category", { exact: true }),
      ).toBeVisible({ timeout: 8_000 });
    }).toPass({ timeout: 25_000 });
    await expect(this.page).toHaveURL(PRODUCTS_PAGE_URL);

    const details = this.getProductDetailsPanel();
    await expect(details.getByText(name, { exact: true })).toBeVisible();
    await expect(details.getByText("Approved", { exact: true })).toBeVisible();
    if (hasPhoto) {
      await expect(details.getByText("No images")).toHaveCount(0);
      await expect(
        details.locator("img").first(),
        "View details should show the product photo",
      ).toBeVisible();
    } else {
      await expect(details.getByText("No images")).toBeVisible();
    }
    await expect(details.getByText("Category", { exact: true })).toBeVisible();
    const cats =
      Array.isArray(categories) && categories.length ? categories : [category];
    const categoryValue = details
      .getByText("Category", { exact: true })
      .locator("xpath=following-sibling::*[1]");
    for (const cat of cats) {
      await expect(categoryValue).toContainText(cat);
    }
    await expect(details.getByText("Type", { exact: true })).toBeVisible();
    await expect(
      details.getByText("Single product", { exact: true }),
    ).toBeVisible();
    await expect(details.getByText("Price", { exact: true })).toBeVisible();
    await expect(details.getByText(this.formatPrice(price))).toBeVisible();
    await expect(
      details.getByText("Cost / margin", { exact: true }),
    ).toBeVisible();
    await expect(details.getByText(this.formatPrice(cost))).toBeVisible();
    await expect(
      details.getByText(
        new RegExp(
          `${this.expectedMargin(price, cost).toFixed(2)}%\\s*margin`,
          "i",
        ),
      ),
    ).toBeVisible();
    await expect(details.getByText("In stock", { exact: true })).toBeVisible();
    if (quantity) {
      await expect(
        details.getByText(String(Number(quantity)), { exact: true }),
      ).toBeVisible();
    }
    if (upc) {
      await expect(details.getByText("UPC", { exact: true })).toBeVisible();
      await expect(details.getByText(upc, { exact: true })).toBeVisible();
    }
    if (customCode) {
      await expect(
        details.getByText("Custom code", { exact: true }),
      ).toBeVisible();
      await expect(
        details.getByText(customCode, { exact: true }),
      ).toBeVisible();
    }
    if (reorderPoint && reorderQty) {
      await expect(
        details.getByText(`${reorderPoint} / ${reorderQty}`),
      ).toBeVisible();
    }
    if (description) {
      await expect(
        details.getByText("Description", { exact: true }),
      ).toBeVisible();
      await expect(details.getByText(description)).toBeVisible();
    }
    await expect(details.getByText("Online delivery")).toBeVisible();
    await expect(details.getByText("Online pickup")).toBeVisible();
    await expect(details.getByText("Sell when out of stock")).toBeVisible();
    await expect(details.getByText("Food stampable (EBT)")).toBeVisible();
    await details.getByRole("button", { name: "Close" }).click();
    await expect(this.productDetailsHeading).toBeHidden({ timeout: 10_000 });
  }

  async verifyCreatedProductEditForm({
    name,
    category = "Quickadd",
    categories,
    cost = "10.00",
    price = "20.00",
    upc,
    brand,
    tag,
    taxes,
    description,
    descriptionRichText,
    customCode,
    foodStampable = false,
    checkId = false,
    quantity,
    reorderPoint,
    reorderQty,
    compareAt,
    hasPhoto = false,
    delivery = true,
    pickup = true,
    relatedProduct,
    vendor,
  }) {
    if (
      !(await this.editProductAction
        .first()
        .isVisible()
        .catch(() => false))
    ) {
      await this.openRowActions(name);
    }
    const productDataPromise = this.page.waitForResponse(
      (res) =>
        res.request().method() === "POST" &&
        res.url().includes(routes.API_URL.getProductDataById),
      { timeout: 20_000 },
    );
    await this.editProductAction.first().click();
    const productDataResponse = await productDataPromise;
    this.assertHttp200(productDataResponse, "get_productdata_ById");
    await expect(this.page).toHaveURL(
      /\/merchants\/inventory\/new-products\/edit\/\d+/,
    );

    await expect(this.backBtn).toBeVisible();
    await expect(this.page.getByText(`Edit ${name}`)).toBeVisible({
      timeout: 15_000,
    });
    await expect(this.singleProductBadge).toBeVisible();
    await expect(this.discardChangesBtn).toBeVisible();
    await expect(this.saveChangesBtn).toBeVisible();
    await expect(this.newProductTitle).toHaveCount(0);
    await expect(this.saveProductBtn).toHaveCount(0);

    await expect(this.productNameInput).toHaveValue(name, { timeout: 15_000 });
    const cats =
      Array.isArray(categories) && categories.length ? categories : [category];
    for (const cat of cats) {
      await expect(this.selectedCategoryChip(cat)).toBeVisible();
    }
    if (hasPhoto) {
      await this.expectCoverPhotoOnForm();
    } else {
      await expect(this.removePhotoBtn).toHaveCount(0);
    }
    if (brand) {
      await expect(this.selectedBrandChip(brand)).toBeVisible();
    }
    if (tag) {
      await expect(this.selectedTagChip(tag)).toBeVisible();
    }
    if (upc) {
      await expect(this.upcInput).toHaveValue(upc);
    }
    await expect(this.costInput).toHaveValue(String(Number(cost).toFixed(2)));
    await expect(this.priceInput).toHaveValue(String(Number(price).toFixed(2)));
    if (compareAt) {
      await expect(this.compareAtInput).toHaveValue(
        String(Number(compareAt).toFixed(2)),
      );
    }
    await this.verifyMarginAndProfitComputed(cost, price);
    if (quantity) {
      await expect(this.availableToSellInput).toHaveValue(String(quantity));
    }
    if (reorderPoint) {
      await expect(this.reorderPointInput).toHaveValue(String(reorderPoint));
    }
    if (reorderQty) {
      await expect(this.reorderQtyInput).toHaveValue(String(reorderQty));
    }
    if (customCode) {
      await expect(this.customCodeInput).toHaveValue(String(customCode));
    }
    if (description) {
      await expect(this.formBody.getByText(description)).toBeVisible();
    }
    if (descriptionRichText) {
      const editor = this.descriptionEditor.first();
      await expect(editor.locator("b, strong").first()).toBeVisible();
      await expect(editor.locator("i, em").first()).toBeVisible();
      await expect(editor.locator("u").first()).toBeVisible();
    }
    if (Array.isArray(taxes)) {
      const uniqueTaxes = [...new Set(taxes)];
      for (const tax of uniqueTaxes) {
        await expect(
          this.formBody.getByText(tax, { exact: true }).first(),
        ).toBeVisible();
      }
      if (uniqueTaxes.length > 1) {
        await expect(
          this.formBody.getByRole("button", { name: /Remove tax/i }),
        ).toHaveCount(uniqueTaxes.length);
      }
    }

    await expect(this.copyToStoresHeading).toBeHidden();
    await expect(this.vendorInfoHeading).toBeVisible();
    await expect(this.vendorAssignAfterCreate).toHaveCount(0);

    await expect(this.sellingChannelsHeading).toBeVisible();
    await expect(this.posChannelBtn).toBeVisible();
    await expect(this.deliveryChannelBtn).toBeVisible();
    await expect(this.pickupChannelBtn).toBeVisible();
    await this.expectToggleChecked(this.posChannelBtn, true);
    await this.expectToggleChecked(this.deliveryChannelBtn, Boolean(delivery));
    await this.expectToggleChecked(this.pickupChannelBtn, Boolean(pickup));
    await this.expectToggleChecked(this.activeOption, true);
    await this.expectToggleChecked(this.checkIdOption, Boolean(checkId));
    await this.expectToggleChecked(
      this.foodStampableOption,
      Boolean(foodStampable),
    );
    if (relatedProduct) {
      await expect(
        this.relatedProductsSearch
          .locator("xpath=../..")
          .getByText(relatedProduct, { exact: true }),
      ).toBeVisible();
    }
    if (vendor) {
      await expect(
        this.formBody.getByText(vendor, { exact: true }).first(),
      ).toBeVisible();
    }

    await this.returnToProductsList();
  }

  async fillUpc(value) {
    await this.upcInput.fill(String(value));
  }

  async generateUpc() {
    await expect(this.generateUpcBtn).toBeVisible();
    const previous = (await this.upcInput.inputValue()).trim();
    await this.generateUpcBtn.click();
    if (/^\d{12}$/.test(previous)) {
      await expect(this.generateNewUpcBtn).toBeVisible({ timeout: 5_000 });
      await this.generateNewUpcBtn.click();
      await expect(this.generateNewUpcBtn).toBeHidden();
    }
    await expect
      .poll(async () => (await this.upcInput.inputValue()).trim(), {
        timeout: 10_000,
        message: "Generate should populate a 12-digit UPC",
      })
      .toMatch(/^\d{12}$/);
    const upc = (await this.upcInput.inputValue()).trim();
    if (previous) {
      expect(upc, "Generated UPC should replace the current code").not.toBe(
        previous,
      );
    }
    return upc;
  }

  async selectCategory(categoryName) {
    const listPromise = this.page.waitForResponse(
      (res) =>
        res.request().method() === "POST" &&
        res.url().includes(routes.API_URL.formCategoryList_URL),
      { timeout: 15_000 },
    );
    await this.categoriesInput.click();
    const categoryListResponse = await this.assertHttp200IfReceived(
      listPromise,
      "category_list",
    );
    if (categoryListResponse) {
      const categoryBody = await categoryListResponse.json();
      expect(categoryBody.status).toBeTruthy();
      expect(categoryBody.msg).toBe("Category Found Successfully.");
      expect(
        Array.isArray(categoryBody.result),
        "Form category list should be an array",
      ).toBeTruthy();
      expect(
        categoryBody.result.length,
        "Form category list should not be empty",
      ).toBeGreaterThan(0);
      sessionDataStorage.set(
        "formCategoryNames",
        categoryBody.result
          .map((item) => this.categoryNameFromApiItem(item))
          .filter(Boolean),
      );
    }

    await this.categoriesInput.fill(categoryName);
    const option = this.page.getByRole("button", {
      name: categoryName,
      exact: true,
    });
    const optionVisible = await option
      .waitFor({ state: "visible", timeout: 10_000 })
      .then(() => true)
      .catch(() => false);
    if (optionVisible) {
      await option.click();
    } else {
      await this.categoriesInput.press("Enter");
    }

    const chip = this.selectedCategoryChip(categoryName);
    const assigned = await chip
      .waitFor({ state: "visible", timeout: 8_000 })
      .then(() => true)
      .catch(() => false);
    if (!assigned) {
      await this.categoriesInput.press("Enter");
      await expect(
        chip,
        `Category "${categoryName}" should be assigned as a chip`,
      ).toBeVisible({ timeout: 8_000 });
    }
    await this.closeOpenList();
    if ((await this.categoriesInput.inputValue()).trim()) {
      await this.categoriesInput.fill("");
    }
    await expect(chip).toBeVisible();
  }

  // selectCategory falls back to Enter, so use this to prove the option exists.
  async verifyCategoryInProductDropdown(categoryName, shouldBeListed = true) {
    await this.closeOpenList();
    await this.categoriesInput.click();
    await this.categoriesInput.fill(categoryName);
    const option = this.page.getByRole("button", {
      name: categoryName,
      exact: true,
    });
    if (shouldBeListed) {
      await expect(
        option.first(),
        `Category "${categoryName}" should be listed in the product Categories dropdown`,
      ).toBeVisible({ timeout: 10_000 });
    } else {
      await this.page.waitForTimeout(1_500);
      await expect(
        option,
        `Category "${categoryName}" should not be listed in the product Categories dropdown`,
      ).toHaveCount(0);
    }
    await this.categoriesInput.fill("");
    await this.closeOpenList();
  }

  // Typing a name that isn't an existing category offers 'Create "name"', which
  // opens a Create category drawer. The category is saved by the drawer itself,
  // not by saving the product.
  categoryCreateOption() {
    return this.getCategoriesSection().getByRole("button", {
      name: /^Create "/,
    });
  }

  createCategoryNameInput() {
    return this.page.getByPlaceholder("Enter category name");
  }

  createCategoryDrawer() {
    return this.createCategoryNameInput().locator(
      "xpath=ancestor::div[.//button[normalize-space()='Create category']][1]",
    );
  }

  createCategoryDrawerBtn() {
    return this.createCategoryDrawer().getByRole("button", {
      name: "Create category",
      exact: true,
    });
  }

  async typeCategoryName(text) {
    await this.closeOpenList();
    await this.categoriesInput.click();
    await this.categoriesInput.fill(text);
  }

  async clearCategoryInput() {
    if ((await this.categoriesInput.inputValue()).trim()) {
      await this.categoriesInput.fill("");
    }
    await this.closeOpenList();
  }

  async verifyCreateCategoryOptionShown(categoryName) {
    await this.typeCategoryName(categoryName);
    await expect(
      this.categoryCreateOption(),
      `A new name should be offered as 'Create "${categoryName}"'`,
    ).toHaveText(`Create "${categoryName}"`, { timeout: 10_000 });
    await this.clearCategoryInput();
  }

  async verifyExistingCategoryNotOfferedForCreate(typedName, existingName) {
    await this.typeCategoryName(typedName);
    await expect(
      this.page.getByRole("button", { name: existingName, exact: true }),
      `Typing "${typedName}" should list existing category "${existingName}"`,
    ).toBeVisible({ timeout: 10_000 });
    await expect(
      this.categoryCreateOption(),
      `Typing "${typedName}" should not offer to create a duplicate of "${existingName}"`,
    ).toHaveCount(0);
    await this.clearCategoryInput();
  }

  async openCreateCategoryDrawer(categoryName) {
    await this.typeCategoryName(categoryName);
    const option = this.categoryCreateOption();
    await expect(option).toHaveText(`Create "${categoryName}"`, {
      timeout: 10_000,
    });
    await option.click();
    await expect(this.createCategoryNameInput()).toBeVisible({
      timeout: 10_000,
    });
    await expect(
      this.createCategoryNameInput(),
      "Create category drawer should prefill the typed name",
    ).toHaveValue(categoryName);
  }

  async cancelCreateCategoryDrawer() {
    await this.createCategoryDrawer()
      .getByRole("button", { name: "Cancel", exact: true })
      .click();
    await expect(this.createCategoryNameInput()).toBeHidden({
      timeout: 10_000,
    });
  }

  async verifyCancelCreateCategoryAddsNothing(categoryName) {
    await this.openCreateCategoryDrawer(categoryName);
    await this.cancelCreateCategoryDrawer();
    await expect(this.selectedCategoryChip(categoryName)).toHaveCount(0);
    await expect(this.categoryChipRemoveButtons()).toHaveCount(0);
    await this.clearCategoryInput();
  }

  async verifyCreateCategoryNameRequired(categoryName) {
    await this.openCreateCategoryDrawer(categoryName);
    await this.createCategoryNameInput().fill("");
    await expect(
      this.createCategoryDrawerBtn(),
      "Create category should be disabled without a name",
    ).toBeDisabled();
    await this.cancelCreateCategoryDrawer();
    await this.clearCategoryInput();
  }

  async verifyCreateCategoryStripsSpecialCharacters(categoryName) {
    await this.openCreateCategoryDrawer(categoryName);
    await this.createCategoryNameInput().fill(`${categoryName}!@#$%^&*`);
    await expect(
      this.createCategoryNameInput(),
      "Create category name should drop special characters",
    ).toHaveValue(categoryName);
    await this.cancelCreateCategoryDrawer();
    await this.clearCategoryInput();
  }

  async submitCreateCategoryDrawer() {
    const responsePromise = this.page.waitForResponse(
      (res) =>
        res.request().method() === "POST" &&
        res.url().includes(routes.API_URL.addCategoryFromProduct_URL),
      { timeout: 20_000 },
    );
    await this.createCategoryDrawerBtn().click();
    const response = await responsePromise;
    this.assertHttp200(response, "add_category");
    return response.json();
  }

  async verifyCreateCategoryDuplicateRejected(categoryName, existingName) {
    await this.openCreateCategoryDrawer(categoryName);
    await this.createCategoryNameInput().fill(existingName);
    const body = await this.submitCreateCategoryDrawer();
    expect(body.message).toBe("Failed");
    expect(body.update_message).toBe("Category title already exist.");
    await expect(
      this.createCategoryNameInput(),
      "Drawer should stay open when the name already exists",
    ).toBeVisible();
    await this.cancelCreateCategoryDrawer();
    await expect(this.categoryChipRemoveButtons()).toHaveCount(0);
    await this.clearCategoryInput();
  }

  async createCategoryFromProductForm(categoryName) {
    await this.openCreateCategoryDrawer(categoryName);
    const body = await this.submitCreateCategoryDrawer();
    expect(body.message).toBe("Success");
    expect(body.update_message).toBe("Category Created");
    await expect(this.createCategoryNameInput()).toBeHidden({
      timeout: 10_000,
    });
    await this.closeOpenList();
    await expect(
      this.selectedCategoryChip(categoryName),
      `Created category "${categoryName}" should be assigned to the product`,
    ).toBeVisible({ timeout: 10_000 });
  }

  async saveProductClick() {
    if (/\/new-products\/duplicate\//.test(this.page.url())) {
      await this.duplicateSaveBtn.click();
      return;
    }
    await this.saveProductBtn.click();
  }

  async verifyNameRequiredError() {
    await expect(this.nameRequiredError.first()).toBeVisible({
      timeout: 10_000,
    });
  }

  async verifyProductNotSaved() {
    await this.verifyAddSingleProductUrl();
    await expect(this.productNameInput).toHaveValue("");
    await expect(this.newProductTitle).toBeVisible();
  }

  // Product edit page → More actions → Stocktake: sets the on-hand quantity.
  async stocktakeFromEdit(newQty, note = "") {
    await this.page.getByRole("button", { name: "More actions" }).click();
    await this.page.getByRole("button", { name: /^Stocktake/ }).click();
    const dialog = this.page.getByRole("dialog", { name: "Stocktake" });
    await expect(dialog).toBeVisible();
    await dialog.getByRole("textbox", { name: "Enter quantity" }).fill(String(newQty));
    if (note) await dialog.getByRole("textbox", { name: "Optional note" }).fill(note);
    const responsePromise = this.page.waitForResponse(
      (res) => res.request().method() === "POST" && res.url() === routes.API_URL.stocktakeSave_URL,
      { timeout: 20_000 },
    );
    await dialog.getByRole("button", { name: "Update stock" }).click();
    const response = await responsePromise;
    expect(response.status(), "create_update_stocktake should return HTTP 200").toBe(200);
    const body = await response.json();
    expect(body.message).toBe("Stocktake created successfully.");
    await expect(dialog).toBeHidden();
    await expect(this.availableToSellInput).toHaveValue(String(newQty));
  }

  async returnToProductsList() {
    const pathname = new URL(this.page.url()).pathname.replace(/\/$/, "");
    const alreadyOnList = pathname.endsWith(
      "/merchants/inventory/new-products",
    );
    if (alreadyOnList) {
      await expect(this.productsHeading).toBeVisible();
      await expect(this.searchBar).toBeVisible();
      return;
    }

    const productListPromise = this.page.waitForResponse(
      (res) => this.isProductListResponse(res),
      { timeout: 25_000 },
    );
    await this.productsMenuLink.click();
    await this.confirmDiscardChangesIfAsked();
    if (/\/new-products\/(add|edit|duplicate)/.test(this.page.url())) {
      await this.productsMenuLink.click();
      await this.confirmDiscardChangesIfAsked();
    }
    const productListResponse = await productListPromise.catch(() => null);
    if (productListResponse)
      this.assertHttp200(productListResponse, "Products_list");
    await expect(this.page).not.toHaveURL(
      /\/new-products\/(add|edit|duplicate)/,
      { timeout: 15_000 },
    );
    await expect(this.productsHeading).toBeVisible({ timeout: 15_000 });
    await expect(this.searchBar).toBeVisible();
  }

  async reopenAddSingleProductForm({
    waitForTaxList = false,
    discardDraft = true,
  } = {}) {
    await this.returnToProductsList();
    const taxListPromise = waitForTaxList
      ? this.page.waitForResponse((res) => this.isTaxListResponse(res), {
          timeout: 20_000,
        })
      : null;
    await this.addProductBtnClick();
    await this.selectSingleProductType();
    await this.continueAddProductType();
    if (taxListPromise) {
      await this.assertTaxListApi(await taxListPromise);
    }
    await this.verifyAddSingleProductUrl();
    if (discardDraft) await this.discardRestoredDraft();
  }

  async discardRestoredDraft() {
    const appeared = await this.startFreshBtn
      .waitFor({ state: "visible", timeout: 3_000 })
      .then(() => true)
      .catch(() => false);
    if (!appeared) return;
    await this.startFreshBtn.click();
    await expect(this.resetDraftConfirmBtn).toBeVisible({ timeout: 10_000 });
    await this.resetDraftConfirmBtn.click();
    await expect(this.resetDraftConfirmBtn).toBeHidden({ timeout: 10_000 });
    await expect(this.draftRestoredBanner).toBeHidden({ timeout: 10_000 });
    await expect(this.startFreshBtn).toBeHidden();
    if (await this.compareAtInput.isVisible().catch(() => false)) {
      await expect(this.compareAtInput).toHaveValue("");
      await expect(this.compareAtLessThanPriceError).toHaveCount(0);
    }
  }

  async leaveAddFormWithoutSaving() {
    await this.page.keyboard.press("Escape");
    await this.variantsMenuLink.click();
    await expect(this.page).toHaveURL(/\/merchants\/inventory\/variants/, {
      timeout: 15_000,
    });
    await expect(this.page).not.toHaveURL(/\/add/);
  }

  async verifyUnsavedDraftRestoreAndStartFresh() {
    const name = `Auto Draft ${Date.now()}`;
    await this.verifyAddSingleProductUrl();
    await this.fillProductName(name);
    await this.selectCategory("Quickadd");
    await this.fillPrice("9.99");
    await expect(this.productNameInput).toHaveValue(name);
    await expect(this.priceInput).toHaveValue("9.99");

    await this.leaveAddFormWithoutSaving();
    await this.verifyProductNotCreatedInListing(name);

    await this.reopenAddSingleProductForm({ discardDraft: false });
    await expect(this.draftRestoredBanner).toBeVisible({ timeout: 10_000 });
    await expect(this.startFreshBtn).toBeVisible();
    await expect(this.productNameInput).toHaveValue(name);
    await expect(this.priceInput).toHaveValue("9.99");
    await expect(this.selectedCategoryChip("Quickadd")).toBeVisible();

    await this.discardRestoredDraft();
    await expect(this.productNameInput).toHaveValue("");
    await expect(this.selectedCategoryChip("Quickadd")).toHaveCount(0);

    await this.verifyProductNotCreatedInListing(name);
  }

  async verifyProductNotCreatedInListing(searchText) {
    await this.returnToProductsList();
    await this.searchListing(searchText);
    await expect(
      this.productRows.filter({ hasText: searchText }),
      `Product "${searchText}" should not be created in the listing after invalid save`,
    ).toHaveCount(0);
    await this.searchListing("");
  }

  async verifyPriceRequiredError() {
    await expect(this.priceRequiredError.first()).toBeVisible({
      timeout: 10_000,
    });
  }

  async verifyPriceNotRequired() {
    await expect(this.priceRequiredError).toHaveCount(0);
  }

  async verifyRequiredAllEmptyValidation() {
    await this.verifyAddSingleProductUrl();
    await expect(this.productNameInput).toHaveValue("");
    await expect(this.categoriesInput).toHaveValue("");
    await expect(this.priceInput).toHaveValue("");
    await this.saveProductClick();
    await this.verifyNameRequiredError();
    await this.verifyCategoriesRequiredError();
    await this.verifyPriceNotRequired();
    await this.verifyAddSingleProductUrl();
    await expect(this.newProductTitle).toBeVisible();
    await expect(this.productNameInput).toHaveValue("");
    await expect(this.categoriesInput).toHaveValue("");
    await expect(this.priceInput).toHaveValue("");
  }

  async verifyRequiredNameEmptyValidation() {
    const upc = `8${Date.now().toString().slice(-11)}`;
    await this.productNameInput.fill("");
    await expect(this.productNameInput).toHaveValue("");
    await this.fillPrice("9.99");
    await this.selectCategory("Quickadd");
    await this.fillUpc(upc);
    await this.saveProductClick();
    await this.verifyNameRequiredError();
    await this.verifyProductNotSaved();
    await this.verifyProductNotCreatedInListing(upc);
  }

  async assertInputStripsCharacters(
    input,
    fieldName,
    blocked,
    { prefix = "1", suffix = "2" } = {},
  ) {
    await expect(input).toBeVisible();
    const expected = `${prefix}${suffix}`;

    for (const ch of blocked) {
      await input.fill("");
      await input.fill(`${prefix}${ch}${suffix}`);
      expect(
        await input.inputValue(),
        `${fieldName} should strip ${JSON.stringify(ch)} after fill`,
      ).toBe(expected);

      await input.fill("");
      await input.click();
      await input.pressSequentially(`${prefix}${ch}${suffix}`);
      expect(
        await input.inputValue(),
        `${fieldName} should strip ${JSON.stringify(ch)} while typing`,
      ).toBe(expected);
    }

    await input.fill("");
    await input.fill(`${prefix}${blocked.join("")}${suffix}`);
    expect(
      await input.inputValue(),
      `${fieldName} should strip ${blocked
        .map((ch) => JSON.stringify(ch))
        .join(" ")} together`,
    ).toBe(expected);
  }

  async verifyProductNameRejectsSpecialCharacters() {
    await this.verifyAddSingleProductUrl();
    await this.assertInputStripsCharacters(
      this.productNameInput,
      "Product name",
      ["~", "-", "\\", ",", "/"],
      { prefix: "A", suffix: "B" },
    );
  }

  async verifyUpcRejectsSpecialCharacters() {
    await this.verifyAddSingleProductUrl();
    await this.assertInputStripsCharacters(this.upcInput, "UPC", [" "]);
  }

  async verifyCustomCodeRejectsSpecialCharacters() {
    await this.verifyAddSingleProductUrl();
    await this.assertInputStripsCharacters(
      this.customCodeInput.first(),
      "Custom code",
      [" ", "|"],
    );
  }

  async verifyCategoriesRequiredError() {
    await expect(this.categoriesRequiredError.first()).toBeVisible({
      timeout: 10_000,
    });
  }

  async verifyRequiredCategoriesEmptyValidation() {
    const name = `Auto Cat Empty ${Date.now()}`;
    const upc = `8${Date.now().toString().slice(-11)}`;
    await this.verifyAddSingleProductUrl();
    await expect(this.categoriesInput).toHaveValue("");
    await this.fillProductName(name);
    await this.fillPrice("9.99");
    await this.fillUpc(upc);
    await this.saveProductClick();
    await this.verifyAddSingleProductUrl();
    await this.verifyCategoriesRequiredError();
    await expect(this.newProductTitle).toBeVisible();
    await expect(this.categoriesInput).toHaveValue("");
    await expect(this.nameRequiredError).toHaveCount(0);
    await this.verifyProductNotCreatedInListing(name);
    await this.verifyProductNotCreatedInListing(upc);
    await this.reopenAddSingleProductForm();
  }

  async verifyPriceOptionalOnAdd() {
    const name = `Auto Price Empty ${Date.now()}`;
    const upc = `8${Date.now().toString().slice(-11)}`;
    await this.verifyAddSingleProductUrl();
    await this.fillProductName(name);
    await this.priceInput.fill("");
    await expect(this.priceInput).toHaveValue("");
    await this.selectCategory("Quickadd");
    await this.fillUpc(upc);

    const addPromise = this.page.waitForResponse(
      (res) =>
        res.request().method() === "POST" &&
        this.isAddProductUrl(res.url()),
      { timeout: 20_000 },
    );
    await this.saveProductClick();
    this.assertHttp200(await addPromise, "add_product");
    await this.verifyPriceNotRequired();
    await expect(this.page).not.toHaveURL(/\/new-products\/add/, {
      timeout: 15_000,
    });
    await this.searchListing(name);
    await expect(
      this.getProductRow(name),
      `Product "${name}" without price should appear in the listing`,
    ).toBeVisible({ timeout: 15_000 });
    await this.reopenAddSingleProductForm();
  }

  async verifyPriceRejectsNegative() {
    await this.priceInput.fill("-5.00");
    const filledValue = await this.priceInput.inputValue();
    expect(
      filledValue,
      "Price should not keep a negative value after fill",
    ).not.toMatch(/-/);
    expect(Number(filledValue) || 0).toBeGreaterThanOrEqual(0);

    await this.priceInput.fill("");
    await this.priceInput.pressSequentially("-9.99");
    const typedValue = await this.priceInput.inputValue();
    expect(
      typedValue,
      "Price should not accept a minus sign while typing",
    ).not.toMatch(/-/);
    expect(Number(typedValue) || 0).toBeGreaterThanOrEqual(0);
  }

  async verifyPriceZeroAllowed() {
    const name = `Auto Price Zero ${Date.now()}`;
    const upc = `8${Date.now().toString().slice(-11)}`;
    await this.verifyAddSingleProductUrl();
    await this.fillProductName(name);
    await this.selectCategory("Quickadd");
    await this.fillUpc(upc);
    await this.fillPrice("0.00");
    await expect(this.priceInput).toHaveValue("0.00");

    const addPromise = this.page.waitForResponse(
      (res) =>
        res.request().method() === "POST" &&
        this.isAddProductUrl(res.url()),
      { timeout: 20_000 },
    );
    await this.saveProductClick();
    this.assertHttp200(await addPromise, "add_product");
    await expect(this.priceGreaterThanZeroError).toHaveCount(0);
    await expect(this.page).not.toHaveURL(/\/new-products\/add/, {
      timeout: 15_000,
    });
    await this.searchListing(name);
    await expect(
      this.getProductRow(name),
      `Product "${name}" with zero price should appear in the listing`,
    ).toBeVisible({ timeout: 15_000 });
    await this.reopenAddSingleProductForm();
  }

  async assertInputRejectsNegative(input, fieldName) {
    await input.fill("-8");
    const filledValue = await input.inputValue();
    expect(
      filledValue,
      `${fieldName} should not keep a negative value after fill`,
    ).not.toMatch(/-/);
    expect(Number(filledValue) || 0).toBeGreaterThanOrEqual(0);

    await input.fill("");
    await input.pressSequentially("-12");
    const typedValue = await input.inputValue();
    expect(
      typedValue,
      `${fieldName} should not accept a minus sign while typing`,
    ).not.toMatch(/-/);
    expect(Number(typedValue) || 0).toBeGreaterThanOrEqual(0);
  }

  async verifyQuantityRejectsNegative() {
    await this.assertInputRejectsNegative(
      this.availableToSellInput,
      "Available to sell",
    );
    await this.assertInputRejectsNegative(
      this.reorderPointInput,
      "Reorder point",
    );
    await this.assertInputRejectsNegative(
      this.reorderQtyInput,
      "Reorder quantity",
    );
  }

  async verifyEditQuantityIsLocked() {
    const previous = await this.availableToSellInput.inputValue();
    await expect(
      this.availableToSellInput,
      "Edit Available to sell should stay locked after the product is created",
    ).toBeDisabled();
    await expect(this.availableToSellLockedHelper).toBeVisible();
    await expect(this.availableToSellInput).toHaveValue(previous);
  }

  async verifyCompareAtLessThanPriceValidation() {
    const name = `Auto CompareAt ${Date.now()}`;
    const upc = `8${Date.now().toString().slice(-11)}`;
    await this.verifyAddSingleProductUrl();
    await this.fillProductName(name);
    await this.selectCategory("Quickadd");
    await this.fillUpc(upc);
    await this.fillPrice("10.00");
    await this.compareAtInput.fill("5.00");
    await this.saveProductClick();
    await expect(this.compareAtLessThanPriceError.first()).toBeVisible({
      timeout: 10_000,
    });
    await this.verifyAddSingleProductUrl();
    await expect(this.newProductTitle).toBeVisible();
    await this.verifyProductNotCreatedInListing(name);
    await this.verifyProductNotCreatedInListing(upc);
    await this.reopenAddSingleProductForm();
  }

  async expectAddProductRejected(errorLocator) {
    const addPromise = this.page
      .waitForResponse(
        (res) =>
          res.request().method() === "POST" &&
          this.isAddProductUrl(res.url()),
        { timeout: 5_000 },
      )
      .catch(() => null);
    await this.saveProductClick();
    await expect(errorLocator).toBeVisible({ timeout: 10_000 });
    const addResponse = await addPromise;
    if (addResponse) this.assertHttp200(addResponse, "add_product");
    await this.verifyAddSingleProductUrl();
    await expect(this.newProductTitle).toBeVisible();
  }

  async verifySameUpcAndCustomCodeRejected() {
    const name = `Auto SameCode ${Date.now()}`;
    await this.verifyAddSingleProductUrl();
    await this.fillProductName(name);
    await this.selectCategory("Quickadd");
    await this.fillPrice("9.99");
    const sharedCode = await this.generateUpc();
    await this.customCodeInput.fill(sharedCode);
    await expect(this.upcInput).toHaveValue(sharedCode);
    await expect(this.customCodeInput).toHaveValue(sharedCode);
    await this.expectAddProductRejected(
      this.sameUpcCustomCodeError
        .or(this.duplicateUpcError)
        .or(this.page.getByRole("alert"))
        .first(),
    );
    await this.verifyProductNotCreatedInListing(name);
    await this.reopenAddSingleProductForm();
  }

  async verifyDuplicateProductNameRejected(existingName) {
    const upc = `8${Date.now().toString().slice(-11)}`;
    await this.verifyAddSingleProductUrl();
    await this.fillProductName(existingName, { assertAvailable: false });
    await this.selectCategory("Quickadd");
    await this.fillPrice("9.99");
    await this.fillUpc(upc);
    await this.expectAddProductRejected(
      this.duplicateNameError.or(this.page.getByRole("alert")).first(),
    );
    await this.verifyProductNotCreatedInListing(upc);
    await this.reopenAddSingleProductForm();
  }

  async verifyDuplicateUpcRejected(existingUpc) {
    const name = `Auto DupUpc ${Date.now()}`;
    await this.verifyAddSingleProductUrl();
    await this.fillProductName(name);
    await this.selectCategory("Quickadd");
    await this.fillPrice("9.99");
    const upcCheckPromise = this.page.waitForResponse(
      (res) =>
        res.request().method() === "POST" &&
        res.url().includes(routes.API_URL.checkUpc),
      { timeout: 15_000 },
    );
    await this.fillUpc(existingUpc);
    await this.upcInput.blur();
    await this.assertHttp200IfReceived(upcCheckPromise, "check_upc");
    await this.expectAddProductRejected(
      this.duplicateUpcError.or(this.page.getByRole("alert")).first(),
    );
    await this.verifyProductNotCreatedInListing(name);
    await this.reopenAddSingleProductForm();
  }

  async verifyDuplicateCustomCodeRejected(existingCustomCode) {
    expect(
      existingCustomCode,
      "Need an existing product custom code to duplicate",
    ).toBeTruthy();
    const name = `Auto DupCustom ${Date.now()}`;
    const upc = `8${Date.now().toString().slice(-11)}`;
    await this.verifyAddSingleProductUrl();
    await this.fillProductName(name);
    await this.selectCategory("Quickadd");
    await this.fillPrice("9.99");
    await this.fillUpc(upc);
    await this.customCodeInput.first().fill(String(existingCustomCode));
    await this.expectAddProductRejected(
      this.duplicateCustomCodeError
        .or(this.sameUpcCustomCodeError)
        .or(this.page.getByRole("alert"))
        .first(),
    );
    await this.verifyProductNotCreatedInListing(name);
    await this.verifyProductNotCreatedInListing(upc);
    await this.reopenAddSingleProductForm();
  }

  async collectVisibleTexts(locator) {
    return locator.evaluateAll((els) =>
      els
        .filter((el) => el.offsetParent !== null)
        .map((el) => (el.innerText || "").replace(/\s+/g, " ").trim())
        .filter(Boolean),
    );
  }

  assertExactList(actual, expected, label) {
    const extra = actual.filter((item) => !expected.includes(item));
    const missing = expected.filter((item) => !actual.includes(item));
    expect(
      extra,
      `${label} has unexpected extra item(s): ${JSON.stringify(extra)}`,
    ).toEqual([]);
    expect(
      missing,
      `${label} is missing item(s): ${JSON.stringify(missing)}`,
    ).toEqual([]);
    expect(actual, `${label} count should match exactly`).toHaveLength(
      expected.length,
    );
  }

  async verifyNoExtraAddSingleFormElements() {
    const actualHeadings = await this.collectVisibleTexts(
      this.formBody.getByRole("heading"),
    );
    const storeCount = Number(sessionDataStorage.get("storeCount") ?? 0);
    const expectedHeadings =
      storeCount > 1
        ? ADD_SINGLE_HEADINGS.concat(OPTIONAL_ADD_SINGLE_HEADINGS)
        : ADD_SINGLE_HEADINGS;
    this.assertExactList(
      actualHeadings,
      expectedHeadings,
      "Add single form headings",
    );

    const actualLabels = await this.collectVisibleTexts(
      this.formBody.locator("label"),
    );
    this.assertExactList(
      actualLabels,
      ADD_SINGLE_LABELS,
      "Add single form labels",
    );

    const actualPlaceholders = await this.formBody
      .locator("input, textarea")
      .evaluateAll((els) =>
        els
          .filter((el) => el.offsetParent !== null)
          .map((el) => el.getAttribute("placeholder") ?? ""),
      );
    this.assertExactList(
      actualPlaceholders,
      ADD_SINGLE_PLACEHOLDERS,
      "Add single form placeholders",
    );

    const actualHeaderButtons = await this.collectVisibleTexts(
      this.formHead.getByRole("button"),
    );
    this.assertExactList(
      actualHeaderButtons,
      ADD_SINGLE_HEADER_BUTTONS,
      "Add single form header buttons",
    );
  }

  async verifyAddSingleProductFormUI() {
    await this.verifyAddSingleProductHeader();
    await this.verifyProductInformationSection();
    await this.verifyPhotosSection();
    await this.verifyDescriptionSection();
    await this.verifyPricingInventorySection();
    await this.verifyCopyToStoresSection();
    await this.verifySellingChannelsSection();
    await this.verifyProductOptionsSection();
    await this.verifySkuCodesSection();
    await this.verifyVendorInformationSection();
    await this.verifyTaxInformationSection();
    await this.verifyRelatedProductsSection();
    await this.verifyNoExtraAddSingleFormElements();
  }

  async verifyEditSingleProductUrl() {
    await expect(this.page).toHaveURL(
      /\/merchants\/inventory\/new-products\/edit\/\d+/,
    );
  }

  async openEditSingleProduct(name) {
    const row = await this.searchCreatedProduct(name);
    const productDataPromise = this.page.waitForResponse(
      (res) =>
        res.request().method() === "POST" &&
        res.url().includes(routes.API_URL.getProductDataById),
      { timeout: 20_000 },
    );
    await row.locator('a[href*="/new-products/edit/"]').first().click();
    await this.verifyEditSingleProductUrl();
    await this.assertHttp200IfReceived(
      productDataPromise,
      "get_productdata_ById",
    );
  }

  async verifyEditSingleProductHeader(name) {
    await expect(this.backBtn).toBeVisible();
    await expect(this.page.getByText(`Edit ${name}`)).toBeVisible({
      timeout: 15_000,
    });
    await expect(this.singleProductBadge).toBeVisible();
    await expect(this.discardChangesBtn).toBeVisible();
    await expect(this.saveChangesBtn).toBeVisible();
    await expect(this.newProductTitle).toHaveCount(0);
    await expect(this.saveProductBtn).toHaveCount(0);
  }

  async verifyEditCannotChangeProductType() {
    await this.verifyEditSingleProductUrl();
    await expect(this.page).not.toHaveURL(/type=variants/);
    await expect(
      this.formHead.getByText("Single product", { exact: true }),
    ).toBeVisible();

    await expect(this.typeTitle).toHaveCount(0);
    await expect(this.typeCards).toHaveCount(0);
    await expect(this.singleProductCard).toHaveCount(0);
    await expect(this.variantsProductCard).toHaveCount(0);
    await expect(this.continueTypeDialogBtn).toHaveCount(0);
    await expect(
      this.formHead.getByRole("button", { name: /Product with variants/i }),
    ).toHaveCount(0);
    await expect(
      this.formHead.getByRole("link", { name: /Product with variants/i }),
    ).toHaveCount(0);
    await expect(
      this.formBody.getByRole("button", { name: /Product with variants/i }),
    ).toHaveCount(0);
    await expect(
      this.formBody.getByRole("link", { name: /Product with variants/i }),
    ).toHaveCount(0);

    await this.formHead.getByText("Single product", { exact: true }).click();
    await this.verifyEditSingleProductUrl();
    await expect(this.page).not.toHaveURL(/type=variants/);
    await expect(
      this.formHead.getByText("Single product", { exact: true }),
    ).toBeVisible();
    await expect(this.typeTitle).toHaveCount(0);
    await expect(this.variantsProductCard).toHaveCount(0);
  }

  async verifyEditDescriptionSection() {
    await expect(this.descriptionHeading).toBeVisible();
    await expect(this.onlineOnlyBadge).toBeVisible();
    await expect(this.descriptionHelper).toBeVisible();
    await expect(this.descriptionBoldBtn).toBeVisible();
    await expect(this.descriptionItalicBtn).toBeVisible();
    await expect(this.descriptionUnderlineBtn).toBeVisible();
    await expect(this.formBody.getByText(/\d+\s*\/\s*2,?000/)).toBeVisible();
  }

  async verifyEditSellingChannelsSection() {
    await expect(this.sellingChannelsHeading).toBeVisible();
    await expect(this.posChannelBtn).toBeVisible();
    await expect(this.deliveryChannelBtn).toBeVisible();
    await expect(this.pickupChannelBtn).toBeVisible();
    await expect(this.posChannelBtn).toBeDisabled();
    await expect(this.deliveryChannelBtn).toBeEnabled();
    await expect(this.pickupChannelBtn).toBeEnabled();
    await this.expectToggleChecked(this.posChannelBtn, true);
    await this.expectToggleChecked(this.deliveryChannelBtn, true);
    await this.expectToggleChecked(this.pickupChannelBtn, true);
  }

  async verifyEditVendorInformationSection() {
    await expect(this.vendorInfoHeading).toBeVisible();
    await expect(this.vendorInfoHelper).toBeVisible();
    await expect(this.vendorAssignAfterCreate).toHaveCount(0);
    const vendorField = this.vendorSearchInput
      .or(this.addVendorBtn)
      .or(
        this.vendorInfoHeading
          .locator("xpath=ancestor::*[.//input or .//button][1]")
          .getByRole("textbox"),
      );
    await expect(
      vendorField.first(),
      "Edit form should let you assign a vendor",
    ).toBeVisible({ timeout: 10_000 });
  }

  async verifyNoExtraEditSingleFormElements() {
    const actualHeadings = await this.collectVisibleTexts(
      this.formBody.getByRole("heading"),
    );
    this.assertExactList(
      actualHeadings,
      ADD_SINGLE_HEADINGS,
      "Edit single form headings",
    );

    const actualLabels = await this.collectVisibleTexts(
      this.formBody.locator("label"),
    );
    const missingLabels = ADD_SINGLE_LABELS.filter(
      (item) => !actualLabels.includes(item),
    );
    expect(
      missingLabels,
      `Edit single form labels missing: ${JSON.stringify(missingLabels)}`,
    ).toEqual([]);

    const actualHeaderButtons = await this.collectVisibleTexts(
      this.formHead.getByRole("button"),
    );
    const expectedHeaderButtons = actualHeaderButtons.includes("More actions")
      ? [...EDIT_SINGLE_HEADER_BUTTONS, "More actions"]
      : EDIT_SINGLE_HEADER_BUTTONS;
    this.assertExactList(
      actualHeaderButtons,
      expectedHeaderButtons,
      "Edit single form header buttons",
    );
  }

  async verifyEditSingleProductFormUI(product) {
    const { name } = product;
    await this.verifyEditSingleProductUrl();
    await this.verifyEditSingleProductHeader(name);
    await this.verifyProductInformationSection();
    await this.verifyPhotosSection();
    await this.verifyEditDescriptionSection();
    await this.verifyPricingInventorySection();
    await expect(this.copyToStoresHeading).toBeHidden();
    await this.verifyEditSellingChannelsSection();
    await this.verifyProductOptionsSection();
    await this.verifySkuCodesSection();
    await this.verifyEditVendorInformationSection();
    await this.verifyTaxInformationSection();
    await this.verifyRelatedProductsSection();
    await this.verifyNoExtraEditSingleFormElements();
    await this.returnToProductsList();
  }

  isProductWriteResponse(res) {
    const method = res.request().method();
    if (method === "GET" || method === "HEAD" || method === "OPTIONS") {
      return false;
    }
    const url = res.url();
    return (
      url.includes(routes.API_URL.updateProduct) ||
      url.includes(routes.API_URL.addProduct) ||
      /add_product|update_product|edit_produc?t|save_product|product_update|updateProduct/i.test(
        url,
      )
    );
  }

  async saveEditedProduct() {
    // Save now stays on the edit form and reloads the product, so wait on
    // the update API and then go back to the listing for the callers.
    const savePromise = this.page.waitForResponse(
      (res) => this.isProductWriteResponse(res),
      { timeout: 25_000 },
    );
    await this.saveChangesBtn.click();
    const saveResponse = await savePromise;
    this.assertHttp200(saveResponse, "edit_produt");
    const saveBody = await saveResponse.json();
    expect(saveBody.status, "edit_produt should return status true").toBe(
      true,
    );
    await this.returnToProductsList();
  }

  async addAnotherCategoryIfAvailable(product) {
    const assigned =
      Array.isArray(product.categories) && product.categories.length
        ? product.categories
        : [product.category || "Quickadd"];
    const section = this.getCategoriesSection();
    await this.openComboboxList(section, this.categoriesInput);
    const extra = await this.pickOpenListOptionNotNamed(assigned, section);
    if (!extra) {
      await this.closeOpenList();
      return;
    }
    const assignedChip = await this.selectedCategoryChip(extra)
      .waitFor({ state: "visible", timeout: 8_000 })
      .then(() => true)
      .catch(() => false);
    await this.closeOpenList();
    if (!assignedChip) return;
    product.categories = [...assigned, extra];
  }

  async assignVendorIfAvailable(product) {
    if (
      await this.addVendorBtn
        .first()
        .isVisible()
        .catch(() => false)
    ) {
      await this.addVendorBtn.first().click();
    }
    const picker = this.vendorSearchInput;
    const visible = await picker
      .waitFor({ state: "visible", timeout: 5_000 })
      .then(() => true)
      .catch(() => false);
    if (!visible) return;
    await picker.click();
    const vendorOption = picker.locator(
      "xpath=ancestor::*[1]/following-sibling::button[normalize-space(.) != ''][1]",
    );
    const appeared = await vendorOption
      .waitFor({ state: "visible", timeout: 10_000 })
      .then(() => true)
      .catch(() => false);
    if (!appeared) return;
    const label = (await vendorOption.innerText()).replace(/\s+/g, " ").trim();
    await vendorOption.click();
    await this.closeOpenList();
    if (label && !LIST_CHROME_LABELS.test(label)) product.vendor = label;
  }

  async editAndSaveSingleProductFields(product) {
    await this.verifyEditSingleProductUrl();
    const qtyBefore = await this.availableToSellInput.inputValue();
    const stamp = Date.now();
    product.previousName = product.name;
    product.name = `Auto Edited ${stamp}`;
    product.cost = "12.50";
    product.price = "24.99";
    product.compareAt = "29.99";
    product.reorderPoint = "3";
    product.reorderQty = "8";
    product.description = "Edited product description";
    product.descriptionRichText = false;
    product.customCode = `ED${String(stamp).slice(-8)}`;
    product.delivery = false;
    product.pickup = true;
    product.foodStampable = true;
    product.checkId = true;
    product.hasPhoto = true;
    if (qtyBefore) product.quantity = qtyBefore;

    await this.fillProductName(product.name);
    product.brand = await this.selectFirstBrand();
    await this.closeOpenList();
    product.tag = await this.selectFirstTag();
    await this.closeOpenList();
    await this.addAnotherCategoryIfAvailable(product);
    if (
      await this.removePhotoBtn
        .first()
        .isVisible()
        .catch(() => false)
    ) {
      product.hasPhoto = true;
    } else {
      await this.addCoverPhoto(undefined, { expectNewBadge: true });
    }
    await this.fillDescription(product.description);
    product.upc = await this.generateUpc();
    await expect(this.generateNewUpcBtn).toHaveCount(0);
    await expect(this.keepCurrentUpcBtn).toHaveCount(0);
    if (await this.costInput.isEnabled()) {
      await this.fillCost(product.cost);
    } else {
      product.cost = (await this.costInput.inputValue()).trim() || product.cost;
    }
    await this.fillPrice(product.price);
    await this.compareAtInput.fill(product.compareAt);
    await expect(this.compareAtLessThanPriceError).toHaveCount(0);
    await this.verifyMarginAndProfitComputed(product.cost, product.price);
    await this.reorderPointInput.fill(product.reorderPoint);
    await this.reorderQtyInput.fill(product.reorderQty);
    await this.customCodeInput.first().fill(product.customCode);
    await this.setToggle(this.deliveryChannelBtn, false);
    await this.setToggle(this.pickupChannelBtn, true);
    await this.setToggle(this.checkIdOption, true);
    await this.setToggle(this.foodStampableOption, true);
    await this.setToggle(this.activeOption, true);
    product.relatedProduct = await this.selectFirstRelatedProduct();
    await this.assignVendorIfAvailable(product);

    await expect(this.productNameInput).toHaveValue(product.name);
    await expect(this.priceInput).toHaveValue(product.price);
    await expect(this.costInput).toHaveValue(product.cost);
    await expect(this.upcInput).toHaveValue(product.upc);
    await expect(this.customCodeInput.first()).toHaveValue(product.customCode);
    await expect(
      this.availableToSellInput,
      "Available to sell / qty should not change in this edit",
    ).toHaveValue(qtyBefore);

    await this.saveEditedProduct();
    await this.searchListing(product.name);
    await expect(
      this.getProductRow(product.name),
      `Edited product "${product.name}" should appear in the listing after save`,
    ).toBeVisible({ timeout: 15_000 });
  }

  async expectEditProductRejected(errorLocator) {
    const savePromise = this.page.waitForResponse(
      (res) => this.isProductWriteResponse(res),
      { timeout: 8_000 },
    );
    await this.saveChangesBtn.click();
    await expect(errorLocator).toBeVisible({ timeout: 10_000 });
    const saveResponse = await this.assertHttp200IfReceived(
      savePromise,
      "update_product",
    );
    if (saveResponse) {
      const body = await saveResponse.json().catch(() => ({}));
      expect(
        body.status,
        "update_product should not succeed for invalid or duplicate data",
      ).toBeFalsy();
    }
    await this.verifyEditSingleProductUrl();
    await expect(this.saveChangesBtn).toBeVisible();
  }

  async verifyProductStillInListing({ name, price }) {
    const row = await this.searchCreatedProduct(name);
    await expect(row.locator("[data-prod-title]")).toHaveText(name);
    if (price) {
      await expect(row.locator("[data-prod-price]")).toContainText(
        this.formatPrice(price),
      );
    }
  }

  async verifyZeroPriceProductInListing(name) {
    const row = await this.searchCreatedProduct(name);
    await expect(row.locator("[data-prod-title]")).toHaveText(name);
    // Listing shows a dash instead of $0.00 for zero-priced products.
    await expect(row.locator("[data-prod-price]")).toHaveText("—");
  }

  async clearAllCategoryChips() {
    await this.closeOpenList();
    const chipRemove = () => this.categoryChipRemoveButtons();
    for (let i = 0; i < 5; i++) {
      const remaining = await chipRemove().count();
      if (remaining === 0) break;
      await chipRemove().first().click();
      await expect
        .poll(async () => chipRemove().count(), {
          timeout: 5_000,
          message: "Category chip should be removed after click",
        })
        .toBeLessThan(remaining);
      await this.closeOpenList();
    }
    await this.closeOpenList();
    await expect(
      chipRemove(),
      "All category chips should be removed",
    ).toHaveCount(0);
  }

  async verifyEditRequiredAllEmptyValidation(product) {
    await this.verifyEditSingleProductUrl();
    await this.productNameInput.fill("");
    await expect(this.productNameInput).toHaveValue("");
    await this.clearAllCategoryChips();
    await this.priceInput.fill("");
    await expect(this.priceInput).toHaveValue("");
    await this.saveChangesBtn.click();
    await this.verifyNameRequiredError();
    await this.verifyCategoriesRequiredError();
    await this.verifyPriceNotRequired();
    await this.verifyEditSingleProductUrl();
    await this.verifyProductStillInListing(product);
  }

  async verifyEditRequiredNameEmptyValidation(product) {
    await this.verifyEditSingleProductUrl();
    await this.productNameInput.fill("");
    await expect(this.productNameInput).toHaveValue("");
    await this.saveChangesBtn.click();
    await this.verifyNameRequiredError();
    await this.verifyEditSingleProductUrl();
    await this.verifyProductStillInListing(product);
  }

  async verifyEditRequiredCategoriesEmptyValidation(product) {
    await this.verifyEditSingleProductUrl();
    await this.clearAllCategoryChips();
    await this.saveChangesBtn.click();
    await this.verifyEditSingleProductUrl();
    await this.verifyCategoriesRequiredError();
    await expect(this.nameRequiredError).toHaveCount(0);
    await this.verifyProductStillInListing(product);
  }

  async verifyEditPriceOptional(product) {
    await this.verifyEditSingleProductUrl();
    await this.priceInput.fill("");
    await expect(this.priceInput).toHaveValue("");
    await this.saveEditedProduct();
    await this.verifyPriceNotRequired();
    await this.verifyProductStillInListing({ name: product.name });

    await this.restorePriceAndChannels(product);
  }

  async verifyEditPriceZeroAllowed(product) {
    await this.verifyEditSingleProductUrl();
    await this.fillPrice("0.00");
    await expect(this.priceInput).toHaveValue("0.00");
    await this.saveEditedProduct();
    await expect(this.priceGreaterThanZeroError).toHaveCount(0);
    await this.verifyZeroPriceProductInListing(product.name);

    await this.restorePriceAndChannels(product);
  }

  // Saving a $0 price turns Delivery and Pickup off on the server, and
  // restoring the price does not turn them back on.
  async verifyEditZeroPriceTurnsOffOnlineChannels(product) {
    await this.openEditSingleProduct(product.name);
    await this.saveEditedChannels({ delivery: true, pickup: true });
    await this.verifyListingChannels(product.name, {
      delivery: true,
      pickup: true,
    });

    await this.openEditSingleProduct(product.name);
    await this.fillPrice("0.00");
    await expect(this.priceInput).toHaveValue("0.00");
    await this.saveEditedProduct();
    await this.verifyZeroPriceProductInListing(product.name);
    await this.verifyListingChannels(product.name, {
      delivery: false,
      pickup: false,
    });

    await this.openEditSingleProduct(product.name);
    await this.expectToggleChecked(this.deliveryChannelBtn, false);
    await this.expectToggleChecked(this.pickupChannelBtn, false);
    await this.returnToProductsList();

    await this.restorePriceAndChannels(product);
  }

  // Restore the original price and channels so later edit tests see the same product.
  async restorePriceAndChannels(product) {
    await this.openEditSingleProduct(product.name);
    await this.fillPrice(product.price);
    await this.saveEditedChannels({
      delivery: Boolean(product.delivery),
      pickup: product.pickup ?? true,
    });
    await this.verifyProductStillInListing(product);
    await this.verifyListingChannels(product.name, {
      delivery: Boolean(product.delivery),
      pickup: product.pickup ?? true,
    });
  }

  async saveEditedChannels({ delivery, pickup }) {
    await this.verifyEditSingleProductUrl();
    const isChecked = async (locator) =>
      (await locator.locator('svg path[d="M5 12l4 4 10-10"]').count()) === 1;
    const changed =
      (await isChecked(this.deliveryChannelBtn)) !== delivery ||
      (await isChecked(this.pickupChannelBtn)) !== pickup;
    // Channels are saved by a separate show-status call after edit_produt.
    const statusPromise = changed
      ? this.page.waitForResponse(
          (res) =>
            res.request().method() === "POST" &&
            res.url().includes(routes.API_URL.productShowStatusUpdate),
          { timeout: 25_000 },
        )
      : null;
    await this.setToggle(this.deliveryChannelBtn, delivery);
    await this.setToggle(this.pickupChannelBtn, pickup);
    await this.saveEditedProduct();
    if (statusPromise) {
      const statusResponse = await statusPromise;
      this.assertHttp200(statusResponse, "product_show_status_update");
    }
  }

  async verifyListingChannels(name, { delivery, pickup }) {
    const row = await this.searchCreatedProduct(name);
    await expect(
      row.getByLabel(delivery ? /Delivery on/i : /Delivery off/i),
    ).toBeVisible();
    await expect(
      row.getByLabel(pickup ? /Pickup on/i : /Pickup off/i),
    ).toBeVisible();
  }

  async verifyEditCompareAtLessThanPriceValidation(product) {
    await this.verifyEditSingleProductUrl();
    await this.fillPrice("10.00");
    await this.compareAtInput.fill("5.00");
    await this.saveChangesBtn.click();
    await expect(this.compareAtLessThanPriceError.first()).toBeVisible({
      timeout: 10_000,
    });
    await this.verifyEditSingleProductUrl();
    await this.verifyProductStillInListing(product);
  }

  async verifyEditProductNameRejectsSpecialCharacters() {
    await this.verifyEditSingleProductUrl();
    await this.assertInputStripsCharacters(
      this.productNameInput,
      "Product name",
      ["~", "-", "\\", ",", "/"],
      { prefix: "A", suffix: "B" },
    );
  }

  async verifyEditUpcRejectsSpecialCharacters() {
    await this.verifyEditSingleProductUrl();
    await this.assertInputStripsCharacters(this.upcInput, "UPC", [" "]);
  }

  async verifyEditCustomCodeRejectsSpecialCharacters() {
    await this.verifyEditSingleProductUrl();
    await this.assertInputStripsCharacters(
      this.customCodeInput.first(),
      "Custom code",
      [" ", "|"],
    );
  }

  async verifyEditOnlyOneBrandCanBeAssigned(product = {}) {
    await this.verifyEditSingleProductUrl();
    await expect(this.brandHelper).toBeVisible();
    const sectionText = (await this.getBrandSection().innerText())
      .replace(/\s+/g, " ")
      .trim();
    const currentBrand =
      product.brand ||
      sectionText
        .replace(/^Brand\s*/i, "")
        .replace(/\s*One brand per product\s*$/i, "")
        .trim();
    expect(currentBrand, "Edit form should already have a brand").toBeTruthy();
    await expect(this.selectedBrandChip(currentBrand)).toBeVisible();

    if (!(await this.brandInput.isVisible().catch(() => false))) {
      await expect(
        this.brandInput,
        "Brand field should not allow adding a second brand while one is assigned",
      ).toBeHidden();
      await expect(this.brandHelper).toBeVisible();
      return;
    }

    const second = await this.pickBrandOptionNotNamed(currentBrand);
    await this.closeOpenList();
    if (second) {
      await expect(this.selectedBrandChip(second)).toBeVisible({
        timeout: 10_000,
      });
      await expect(
        this.selectedBrandChip(currentBrand),
        "A product can have only one brand; selecting another should replace the first",
      ).toHaveCount(0);
    } else {
      await expect(this.selectedBrandChip(currentBrand)).toBeVisible();
    }
    await expect(this.brandHelper).toBeVisible();
  }

  async verifyEditSameUpcAndCustomCodeRejected(product) {
    await this.verifyEditSingleProductUrl();
    const sharedCode = (await this.upcInput.inputValue()).trim() || product.upc;
    expect(
      sharedCode,
      "Edit form should have a UPC to collide with",
    ).toBeTruthy();
    await this.customCodeInput.first().fill(sharedCode);
    await expect(this.upcInput).toHaveValue(sharedCode);
    await expect(this.customCodeInput.first()).toHaveValue(sharedCode);
    await this.expectEditProductRejected(
      this.sameUpcCustomCodeError
        .or(this.duplicateUpcError)
        .or(this.page.getByRole("alert"))
        .first(),
    );
    await this.verifyProductStillInListing(product);
  }

  async verifyEditDuplicateProductNameRejected(product, existingName) {
    expect(
      existingName,
      "Need another product name to duplicate on edit",
    ).toBeTruthy();
    await this.verifyEditSingleProductUrl();
    await this.fillProductName(existingName, { assertAvailable: false });
    await this.expectEditProductRejected(
      this.duplicateNameError.or(this.page.getByRole("alert")).first(),
    );
    await this.verifyProductStillInListing(product);
  }

  async verifyEditDuplicateUpcRejected(product, existingUpc) {
    expect(
      existingUpc,
      "Need another product UPC to duplicate on edit",
    ).toBeTruthy();
    await this.verifyEditSingleProductUrl();
    const upcCheckPromise = this.page.waitForResponse(
      (res) =>
        res.request().method() === "POST" &&
        res.url().includes(routes.API_URL.checkUpc),
      { timeout: 15_000 },
    );
    await this.fillUpc(existingUpc);
    await this.upcInput.blur();
    await this.assertHttp200IfReceived(upcCheckPromise, "check_upc");
    await this.expectEditProductRejected(
      this.duplicateUpcError.or(this.page.getByRole("alert")).first(),
    );
    await this.verifyProductStillInListing(product);
  }

  async verifyEditDuplicateCustomCodeRejected(product, existingCustomCode) {
    expect(
      existingCustomCode,
      "Need another product custom code to duplicate on edit",
    ).toBeTruthy();
    await this.verifyEditSingleProductUrl();
    await this.customCodeInput.first().fill(String(existingCustomCode));
    await this.expectEditProductRejected(
      this.duplicateCustomCodeError
        .or(this.sameUpcCustomCodeError)
        .or(this.page.getByRole("alert"))
        .first(),
    );
    await this.verifyProductStillInListing(product);
  }

  async confirmDiscardChangesIfAsked() {
    const shown = await this.discardChangesDialogTitle
      .waitFor({ state: "visible", timeout: 5_000 })
      .then(() => true)
      .catch(() => false);
    if (!shown) return;
    // "Discard changes" button opens a dialog with "Discard"; leaving the page shows "Discard & leave".
    await this.discardAndLeaveBtn.or(this.discardConfirmBtn).first().click();
    await expect(this.discardChangesDialogTitle).toBeHidden({
      timeout: 10_000,
    });
  }

  async reopenEditIfLeftForm(productName) {
    if (/\/new-products\/edit\//.test(this.page.url())) return;
    await this.openEditSingleProduct(productName);
  }

  async stayOnUnsavedLeaveDialog() {
    await expect(this.discardChangesDialogTitle).toBeVisible({
      timeout: 10_000,
    });
    await expect(this.discardAndLeaveBtn).toBeVisible();
    await this.keepEditingBtn.click();
    await expect(this.discardChangesDialogTitle).toBeHidden({
      timeout: 10_000,
    });
  }

  async verifyEditDiscardChangesRestoresFields(product) {
    await this.verifyEditSingleProductUrl();
    const originalName = (await this.productNameInput.inputValue()).trim();
    const originalPrice = (await this.priceInput.inputValue()).trim();
    expect(originalName, "Edit form should load the current product name").toBe(
      product.name,
    );

    const dirtyName = `Temp Discard ${Date.now()}`;
    await this.fillProductName(dirtyName, { assertAvailable: false });
    await this.fillPrice("11.11");
    await expect(this.productNameInput).toHaveValue(dirtyName);
    await expect(this.priceInput).toHaveValue("11.11");

    await this.discardChangesBtn.click();
    await this.confirmDiscardChangesIfAsked();
    await this.reopenEditIfLeftForm(originalName);
    await expect(this.productNameInput).toHaveValue(originalName, {
      timeout: 10_000,
    });
    await expect(this.priceInput).toHaveValue(originalPrice);
    await this.verifyEditSingleProductUrl();
    await expect(this.page.getByText(`Edit ${originalName}`)).toBeVisible();
  }

  async verifyEditUnsavedLeaveStayThenDiscard(product) {
    await this.verifyEditSingleProductUrl();
    const originalName = product.name;
    const dirtyName = `Temp Leave ${Date.now()}`;
    await this.fillProductName(dirtyName, { assertAvailable: false });
    await this.fillPrice("12.12");
    await expect(this.productNameInput).toHaveValue(dirtyName);

    await this.backBtn.click();
    await this.stayOnUnsavedLeaveDialog();
    await this.verifyEditSingleProductUrl();
    await expect(this.productNameInput).toHaveValue(dirtyName);
    await expect(this.priceInput).toHaveValue("12.12");

    await this.productsMenuLink.click();
    const askedToLeave = await this.discardChangesDialogTitle
      .waitFor({ state: "visible", timeout: 3_000 })
      .then(() => true)
      .catch(() => false);
    if (askedToLeave) await this.discardAndLeaveBtn.click();
    await expect(this.page).not.toHaveURL(/\/new-products\/edit\//, {
      timeout: 15_000,
    });
    await expect(this.productsHeading).toBeVisible({ timeout: 15_000 });
    await this.searchListing(originalName);
    await expect(
      this.getProductRow(originalName),
      "Discard & leave should keep the original product in the listing",
    ).toBeVisible({ timeout: 15_000 });
    await expect(this.getProductRow(dirtyName)).toHaveCount(0);
  }

  async verifyEditGenerateUpcKeepThenReplace(product) {
    await this.verifyEditSingleProductUrl();
    const original = (await this.upcInput.inputValue()).trim();
    expect(original, "Edit form should already have a UPC").toMatch(/^\d{12}$/);

    await this.generateUpcBtn.click();
    await expect(this.keepCurrentUpcBtn).toBeVisible({ timeout: 5_000 });
    await expect(this.generateNewUpcBtn).toBeVisible();
    await this.keepCurrentUpcBtn.click();
    await expect(this.generateNewUpcBtn).toBeHidden();
    await expect(this.upcInput).toHaveValue(original);

    await this.generateUpcBtn.click();
    await expect(this.generateNewUpcBtn).toBeVisible({ timeout: 5_000 });
    await this.generateNewUpcBtn.click();
    await expect(this.generateNewUpcBtn).toBeHidden();
    await expect
      .poll(async () => (await this.upcInput.inputValue()).trim(), {
        timeout: 10_000,
        message: "Generate new should replace the current UPC",
      })
      .toMatch(/^\d{12}$/);
    const replaced = (await this.upcInput.inputValue()).trim();
    expect(replaced, "Generate new should not keep the previous UPC").not.toBe(
      original,
    );

    await this.discardChangesBtn.click();
    await this.confirmDiscardChangesIfAsked();
    await this.reopenEditIfLeftForm(product.name);
    await expect(this.upcInput).toHaveValue(original, { timeout: 10_000 });
    await this.verifyEditSingleProductUrl();
  }

  async removeAllPhotos() {
    for (let i = 0; i < 10; i++) {
      const remaining = await this.removePhotoBtn.count();
      if (remaining === 0) break;
      await this.removePhotoBtn.first().click();
      await expect
        .poll(async () => this.removePhotoBtn.count(), {
          timeout: 10_000,
          message: "Remove photo should drop the photo count",
        })
        .toBeLessThan(remaining);
    }
    await expect(this.removePhotoBtn).toHaveCount(0);
  }

  async verifyEditRemoveCoverPhotoPersists(product) {
    await this.verifyEditSingleProductUrl();
    const hasCover = await this.removePhotoBtn
      .first()
      .isVisible()
      .catch(() => false);
    if (!hasCover) {
      await this.addCoverPhoto(undefined, { expectNewBadge: true });
    }
    await this.expectCoverPhotoOnForm();
    await this.removeAllPhotos();
    await expect(this.addPhotosBtn).toBeVisible();
    await this.saveEditedProduct();
    product.hasPhoto = false;
    await this.verifyCreatedProductInListing(product);
    await this.openRowActions(product.name);
    await this.verifyCreatedProductViewDetails(product);
    await this.openEditSingleProduct(product.name);
    await expect(this.removePhotoBtn).toHaveCount(0);
    await expect(this.addPhotosBtn).toBeVisible();
    await this.returnToProductsList();
  }

  async verifyEditActiveOffShowsInactiveOnListing(product) {
    await this.verifyEditSingleProductUrl();
    const checkMark = this.activeOption.locator(
      'svg path[d="M5 12l4 4 10-10"]',
    );
    const alreadyOff = (await checkMark.count()) === 0;
    if (!alreadyOff) {
      await this.activeOption.click({ force: true });
      await this.expectToggleChecked(this.activeOption, false);
      await this.saveEditedProduct();
    } else {
      await this.returnToProductsList();
    }

    await this.openEditSingleProduct(product.name);
    await this.expectToggleChecked(this.activeOption, false);
    await this.returnToProductsList();

    const row = await this.searchCreatedProduct(product.name);
    const listingStatus = row.getByText(/Inactive|Disabled/i);
    if (await listingStatus.count()) {
      await expect(listingStatus.first()).toBeVisible();
    }
    await this.openRowActions(product.name);
    await this.viewDetailsAction.first().click();
    await expect(this.productDetailsHeading).toBeVisible({ timeout: 10_000 });
    const details = this.getProductDetailsPanel();
    await expect(
      details
        .getByRole("radio", { name: /^Disabled$/i, checked: true })
        .or(details.getByText("Disabled", { exact: true }))
        .first(),
      "View details should show Disabled when Active is unchecked",
    ).toBeVisible({ timeout: 10_000 });
    await details.getByRole("button", { name: "Close" }).click();
    await expect(this.productDetailsHeading).toBeHidden({ timeout: 10_000 });
  }

  productIdFromUrl() {
    const match = this.page.url().match(/\/(?:edit|duplicate)\/(\d+)/);
    return match ? match[1] : "";
  }

  async verifyDuplicateProductUrl(sourceId) {
    const pattern = sourceId
      ? new RegExp(
          `/merchants/inventory/new-products/duplicate/${sourceId}(?:\\b|$)`,
        )
      : /\/merchants\/inventory\/new-products\/duplicate\/\d+/;
    await expect(this.page).toHaveURL(pattern);
  }

  async verifyDuplicateProductHeader() {
    await this.verifyDuplicateProductUrl();
    await expect(this.duplicateSaveBtn).toBeVisible({ timeout: 15_000 });
    await expect(this.duplicateProductTitle).toBeVisible();
    await expect(this.saveProductBtn).toHaveCount(0);
    await expect(this.saveChangesBtn).toHaveCount(0);
    await expect(this.backBtn).toBeVisible();
    const isVariant =
      (await this.variantCheckboxes().count()) > 0 ||
      (await this.variantsProductBadge.isVisible().catch(() => false));
    if (isVariant) {
      await expect(this.variantsProductBadge).toBeVisible();
      await expect(
        this.formHead.getByText("Single product", { exact: true }),
      ).toHaveCount(0);
    } else {
      await expect(this.singleProductBadge).toBeVisible();
    }
  }

  async openMoreActionsMenu() {
    await this.verifyEditSingleProductUrl();
    const alreadyOpen = await this.duplicateProductAction
      .first()
      .isVisible()
      .catch(() => false);
    if (alreadyOpen) return;
    if (!(await this.moreActionsBtn.isVisible().catch(() => false))) {
      if (await this.priceInput.isVisible().catch(() => false)) {
        const currentPrice =
          (await this.priceInput.inputValue()).trim() || "24.99";
        await this.fillPrice((Number(currentPrice) + 0.01).toFixed(2));
      } else {
        const names = await this.readVariantCombinationNames();
        if (names.length) {
          const priceBox = this.getVariantRow(names[0]).getByRole("textbox", {
            name: "Price $",
          });
          const current =
            (await priceBox.inputValue()).trim() || "20.00";
          await this.fillVariantPrice(
            names[0],
            (Number(current) + 0.01).toFixed(2),
          );
        }
      }
      await expect(this.moreActionsBtn).toBeVisible({ timeout: 8_000 });
    }
    await this.moreActionsBtn.click();
  }

  async verifyDuplicateProductActionVisible() {
    await this.openMoreActionsMenu();
    await expect(this.duplicateProductAction.first()).toBeVisible({
      timeout: 10_000,
    });
    await this.page.keyboard.press("Escape");
    await this.returnToProductsList();
  }

  async openDuplicateFromEdit() {
    await this.verifyEditSingleProductUrl();
    const sourceId = this.productIdFromUrl();
    const productDataPromise = this.page.waitForResponse(
      (res) =>
        res.request().method() === "POST" &&
        res.url().includes(routes.API_URL.getProductDataById),
      { timeout: 20_000 },
    );
    await this.openMoreActionsMenu();
    await expect(this.duplicateProductAction.first()).toBeVisible({
      timeout: 10_000,
    });
    await this.duplicateProductAction.first().click();
    await this.confirmDiscardChangesIfAsked();
    await this.verifyDuplicateProductUrl(sourceId);
    await this.assertHttp200IfReceived(
      productDataPromise,
      "get_productdata_ById",
    );
    await this.verifyDuplicateProductHeader();
    return sourceId;
  }

  async verifyDuplicateFormClearsUniqueFields(source) {
    const copyName = (await this.productNameInput.inputValue()).trim();
    expect(
      copyName,
      "Duplicate form should not keep the original product name",
    ).not.toBe(source.name);

    const copyUpc = (await this.upcInput.inputValue()).trim();
    if (source.upc) {
      expect(
        copyUpc,
        "Duplicate form should not reuse the original UPC",
      ).not.toBe(source.upc);
    }

    const copyCustom = (await this.customCodeInput.first().inputValue()).trim();
    if (source.customCode) {
      expect(
        copyCustom,
        "Duplicate form should not reuse the original custom code",
      ).not.toBe(source.customCode);
    }
  }

  async verifyDuplicateFormCopiesSourceFields(source) {
    const cats =
      Array.isArray(source.categories) && source.categories.length
        ? source.categories
        : [source.category || "Quickadd"];
    for (const cat of cats) {
      await expect(this.selectedCategoryChip(cat)).toBeVisible();
    }
    if (source.brand) {
      await expect(this.selectedBrandChip(source.brand)).toBeVisible();
    }
    if (source.tag) {
      await expect(this.selectedTagChip(source.tag)).toBeVisible();
    }
    if (source.price) {
      await expect(this.priceInput).toHaveValue(
        String(Number(source.price).toFixed(2)),
      );
    }
    if (source.cost) {
      await expect(this.costInput).toHaveValue(
        String(Number(source.cost).toFixed(2)),
      );
    }
    if (source.compareAt) {
      await expect(this.compareAtInput).toHaveValue(
        String(Number(source.compareAt).toFixed(2)),
      );
    }
    if (source.description) {
      await expect(this.formBody.getByText(source.description)).toBeVisible();
    }
    if (source.hasPhoto) {
      await this.expectCoverPhotoOnForm();
    }
    await expect(this.deliveryChannelBtn).toBeVisible();
    await expect(this.pickupChannelBtn).toBeVisible();
    await expect(this.deliveryChannelBtn).toBeDisabled();
    await expect(this.pickupChannelBtn).toBeDisabled();
    await this.expectToggleChecked(this.checkIdOption, Boolean(source.checkId));
    await this.expectToggleChecked(
      this.foodStampableOption,
      Boolean(source.foodStampable),
    );
    if (Array.isArray(source.taxes)) {
      if (source.taxes.length === 0) {
        await expect(this.removeTaxBtn).toHaveCount(0);
        await expect(this.defaultTaxName).toHaveCount(0);
      } else {
        for (const tax of [...new Set(source.taxes)]) {
          await expect(
            this.formBody.getByText(tax, { exact: true }).first(),
          ).toBeVisible();
        }
      }
    } else {
      await expect(
        this.defaultTaxName.or(this.removeTaxBtn).first(),
      ).toBeVisible();
    }
    await expect(this.vendorAssignAfterCreate).toBeVisible();
    if (source.relatedProduct) {
      await expect(
        this.relatedProductsSearch
          .locator("xpath=../..")
          .getByText(source.relatedProduct, { exact: true }),
      ).toBeVisible();
    }
  }

  async verifyDuplicateDoesNotChangeOriginal(source) {
    await this.returnToProductsList();
    await this.verifyCreatedProductInListing({
      name: source.name,
      category: source.category || "Quickadd",
      categories: source.categories,
      price: source.price,
      upc: source.upc,
      hasPhoto: source.hasPhoto,
      delivery: source.delivery,
      pickup: source.pickup,
    });
  }

  async expectDuplicateProductRejected(errorLocator) {
    const addPromise = this.page
      .waitForResponse(
        (res) =>
          res.request().method() === "POST" &&
          this.isAddProductUrl(res.url()),
        { timeout: 5_000 },
      )
      .catch(() => null);
    await this.saveProductClick();
    await expect(errorLocator).toBeVisible({ timeout: 10_000 });
    const addResponse = await addPromise;
    if (addResponse) this.assertHttp200(addResponse, "add_product");
    await this.verifyDuplicateProductUrl();
    await expect(this.duplicateSaveBtn).toBeVisible();
  }

  async ensureUniqueCodesOnDuplicateForm(source) {
    const currentUpc = (await this.upcInput.inputValue()).trim();
    if (!currentUpc || currentUpc === source.upc) {
      await this.generateUpc();
    }
    const currentCustom = (
      await this.customCodeInput.first().inputValue()
    ).trim();
    if (!currentCustom || currentCustom === source.customCode) {
      await this.customCodeInput
        .first()
        .fill(`DP${Date.now().toString().slice(-8)}`);
    }
  }

  async captureSourceUniqueFields(product) {
    await this.verifyEditSingleProductUrl();
    const upc = (await this.upcInput.inputValue()).trim();
    const customCode = (await this.customCodeInput.first().inputValue()).trim();
    const name = (await this.productNameInput.inputValue()).trim();
    const price = (await this.priceInput.inputValue()).trim();
    if (upc) product.upc = upc;
    if (customCode) product.customCode = customCode;
    if (name) product.name = name;
    if (price) product.price = price;
  }

  async openDuplicateFromSource(product) {
    await this.openEditSingleProduct(product.name);
    await this.captureSourceUniqueFields(product);
    await this.openDuplicateFromEdit();
  }

  async assertDuplicateDidNotCreate(copySearch, source) {
    await this.verifyProductNotCreatedInListing(copySearch);
    await this.searchListing(source.name);
    await expect(
      this.getProductRow(source.name),
      "Original product should stay in the listing after a rejected duplicate save",
    ).toBeVisible({ timeout: 15_000 });
  }

  async verifyDuplicateCannotSaveWithOriginalName(source) {
    await this.openDuplicateFromSource(source);
    await this.fillProductName(source.name, { assertAvailable: false });
    await this.ensureUniqueCodesOnDuplicateForm(source);
    await this.expectDuplicateProductRejected(
      this.duplicateNameError.or(this.page.getByRole("alert")).first(),
    );
    await this.returnToProductsList();
    await this.searchListing(source.name);
    await expect(this.getProductRow(source.name)).toBeVisible({
      timeout: 15_000,
    });
  }

  async verifyDuplicateCannotSaveWithOriginalUpc(source) {
    await this.openDuplicateFromSource(source);
    expect(source.upc, "Need the source UPC to assert uniqueness").toBeTruthy();
    const copyName = `Auto DupUpc ${Date.now()}`;
    await this.fillProductName(copyName);
    const upcCheckPromise = this.page.waitForResponse(
      (res) =>
        res.request().method() === "POST" &&
        res.url().includes(routes.API_URL.checkUpc),
      { timeout: 15_000 },
    );
    await this.fillUpc(source.upc);
    await this.upcInput.blur();
    await this.assertHttp200IfReceived(upcCheckPromise, "check_upc");
    const custom = `DP${Date.now().toString().slice(-8)}`;
    await this.customCodeInput
      .first()
      .fill(
        custom === source.upc ? `DX${Date.now().toString().slice(-8)}` : custom,
      );
    await this.expectDuplicateProductRejected(
      this.duplicateUpcError.or(this.page.getByRole("alert")).first(),
    );
    await this.assertDuplicateDidNotCreate(copyName, source);
  }

  async verifyDuplicateCannotSaveWithOriginalCustomCode(source) {
    await this.openDuplicateFromSource(source);
    expect(
      source.customCode,
      "Need the source custom code to assert uniqueness",
    ).toBeTruthy();
    const copyName = `Auto DupCc ${Date.now()}`;
    await this.fillProductName(copyName);
    await this.generateUpc();
    await this.customCodeInput.first().fill(String(source.customCode));
    await this.expectDuplicateProductRejected(
      this.duplicateCustomCodeError
        .or(this.sameUpcCustomCodeError)
        .or(this.page.getByRole("alert"))
        .first(),
    );
    await this.assertDuplicateDidNotCreate(copyName, source);
  }

  async verifyDuplicateSameUpcAndCustomCodeRejected(source) {
    await this.openDuplicateFromSource(source);
    const copyName = `Auto DupSame ${Date.now()}`;
    await this.fillProductName(copyName);
    const sharedCode = await this.generateUpc();
    await this.customCodeInput.first().fill(sharedCode);
    await expect(this.upcInput).toHaveValue(sharedCode);
    await expect(this.customCodeInput.first()).toHaveValue(sharedCode);
    await this.expectDuplicateProductRejected(
      this.sameUpcCustomCodeError
        .or(this.duplicateUpcError)
        .or(this.page.getByRole("alert"))
        .first(),
    );
    await this.assertDuplicateDidNotCreate(copyName, source);
  }

  async verifyDuplicateRequiredNameEmpty(source) {
    await this.openDuplicateFromSource(source);
    await this.productNameInput.fill("");
    await expect(this.productNameInput).toHaveValue("");
    await this.ensureUniqueCodesOnDuplicateForm(source);
    await this.saveProductClick();
    await this.verifyNameRequiredError();
    await this.verifyDuplicateProductUrl();
    await expect(this.duplicateSaveBtn).toBeVisible();
    await this.returnToProductsList();
    await this.searchListing(source.name);
    await expect(this.getProductRow(source.name)).toBeVisible({
      timeout: 15_000,
    });
  }

  async verifyDuplicatePriceZeroAllowed(source) {
    await this.openDuplicateFromSource(source);
    const copyName = `Auto DupZero ${Date.now()}`;
    await this.fillProductName(copyName);
    await this.ensureUniqueCodesOnDuplicateForm(source);
    await this.fillPrice("0.00");
    await expect(this.priceInput).toHaveValue("0.00");

    const addPromise = this.page.waitForResponse(
      (res) =>
        res.request().method() === "POST" &&
        this.isAddProductUrl(res.url()),
      { timeout: 20_000 },
    );
    await this.saveProductClick();
    this.assertHttp200(await addPromise, "add_product");
    await expect(this.priceGreaterThanZeroError).toHaveCount(0);
    await expect(this.page).not.toHaveURL(/\/new-products\/duplicate\//, {
      timeout: 15_000,
    });
    await this.verifyZeroPriceProductInListing(copyName);
    await this.verifyProductStillInListing(source);
  }

  async verifyDuplicateIgnoresUnsavedEdits(source) {
    await this.openEditSingleProduct(source.name);
    const dirtyName = `Temp Dup Dirty ${Date.now()}`;
    await this.fillProductName(dirtyName, { assertAvailable: false });
    await this.fillPrice("99.99");
    await expect(this.productNameInput).toHaveValue(dirtyName);
    await this.openDuplicateFromEdit();
    const copyName = (await this.productNameInput.inputValue()).trim();
    expect(copyName, "Duplicate should not copy unsaved name edits").not.toBe(
      dirtyName,
    );
    await expect(this.priceInput).toHaveValue(
      String(Number(source.price).toFixed(2)),
    );
    await this.returnToProductsList();
    await this.searchListing(dirtyName);
    await expect(this.getProductRow(dirtyName)).toHaveCount(0);
    await this.searchListing(source.name);
    await expect(this.getProductRow(source.name)).toBeVisible({
      timeout: 15_000,
    });
  }

  async saveDuplicateAsNewProduct(source) {
    await this.openEditSingleProduct(source.name);
    await this.openDuplicateFromEdit();
    const stamp = Date.now();
    const copy = {
      name: `Auto Dup ${stamp}`,
      category: source.category || "Quickadd",
      categories: source.categories,
      cost: source.cost,
      price: source.price,
      hasPhoto: source.hasPhoto,
      delivery: true,
      pickup: true,
    };
    await this.fillProductName(copy.name);
    copy.hasPhoto = await this.removePhotoBtn
      .first()
      .isVisible()
      .catch(() => false);
    copy.upc = await this.generateUpc();
    copy.customCode = `DP${String(stamp).slice(-8)}`;
    await this.customCodeInput.first().fill(copy.customCode);
    const addPromise = this.page.waitForResponse(
      (res) =>
        res.request().method() === "POST" &&
        this.isAddProductUrl(res.url()),
      { timeout: 20_000 },
    );
    await this.saveProductClick();
    const addResponse = await addPromise;
    this.assertHttp200(addResponse, "add_product");
    await expect(this.page).not.toHaveURL(/\/new-products\/duplicate\//, {
      timeout: 15_000,
    });
    await this.verifyCreatedProductInListing(copy);
    await this.verifyCreatedProductInListing(source);
    if (source.upc) {
      await this.searchListing(source.upc);
      await expect(this.getProductRow(source.name)).toBeVisible({
        timeout: 15_000,
      });
      await expect(this.getProductRow(copy.name)).toHaveCount(0);
    }
    return copy;
  }

  async verifyDuplicateNoTaxProduct() {
    await this.returnToProductsList();
    await this.searchListing("Auto NoTax");
    const row = this.getProductRow("Auto NoTax");
    const found = await row
      .waitFor({ state: "visible", timeout: 8_000 })
      .then(() => true)
      .catch(() => false);
    if (!found) {
      const product = {
        name: `Auto NoTax ${Date.now()}`,
        category: "Quickadd",
        cost: "10.00",
        price: "20.00",
      };
      await this.reopenAddSingleProductForm({ waitForTaxList: true });
      await this.addProductWithoutTax(product);
      await this.openEditSingleProduct(product.name);
    } else {
      const name = (await row.locator("[data-prod-title]").innerText()).trim();
      await this.openEditSingleProduct(name);
    }
    await expect(this.removeTaxBtn).toHaveCount(0);
    await this.openDuplicateFromEdit();
    await expect(this.removeTaxBtn).toHaveCount(0);
    await expect(this.defaultTaxName).toHaveCount(0);
    await this.returnToProductsList();
  }

  async verifyDuplicateInactiveProduct(source) {
    await this.openEditSingleProduct(source.name);
    await this.expectToggleChecked(this.activeOption, false);
    await this.openDuplicateFromEdit();
    await this.expectToggleChecked(this.activeOption, false);
    await this.returnToProductsList();
    const row = await this.searchCreatedProduct(source.name);
    const listingStatus = row.getByText(/Inactive|Disabled/i);
    if (await listingStatus.count()) {
      await expect(listingStatus.first()).toBeVisible();
    }
  }

  async verifyAddVariantsProductUrl() {
    await expect(this.page).toHaveURL(
      /\/merchants\/inventory\/new-products\/add\?type=variants/,
    );
  }

  async reopenAddVariantsProductForm({ discardDraft = true } = {}) {
    await this.returnToProductsList();
    await this.addProductBtnClick();
    await this.selectVariantsProductType();
    await this.continueAddProductType();
    await this.verifyAddVariantsProductUrl();
    if (discardDraft) await this.discardRestoredDraft();
  }

  getAttributesSection() {
    return this.attributesHeading.locator("xpath=ancestor::section[1]");
  }

  getVariantsSection() {
    return this.variantsHeading.locator("xpath=ancestor::section[1]");
  }

  variantCheckboxes() {
    return this.getVariantsSection().getByRole("checkbox", {
      name: /^Select (?!all)/i,
    });
  }

  // Scoped to this combination's card only. The old "div with checkbox and a
  // Price $ box" match fell back to the shared list when this row was
  // expanded (expanded inputs are not named "Price $"), so actions hit
  // another variant.
  getVariantRow(combination) {
    return this.getVariantCard(combination);
  }

  // Inline UPC / Cost / Price boxes only exist while the row is collapsed.
  async collapseVariantRow(combination) {
    const inventoryTab = this.getVariantInventoryTab(combination);
    if (!(await inventoryTab.isVisible().catch(() => false))) return;
    const header = this.getVariantHeaderRow(combination);
    const box = await header.boundingBox();
    await header.click({
      position: {
        x: Math.max((box?.width || 40) - 16, 8),
        y: (box?.height || 24) / 2,
      },
    });
    await expect(inventoryTab).toBeHidden({ timeout: 8_000 });
  }

  // Outermost div holding this combination's checkbox and no other variant's,
  // i.e. the row header plus its expanded panel when open.
  getVariantCard(combination) {
    const escaped = String(combination).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    return this.getVariantsSection()
      .locator("div")
      .filter({
        has: this.page.getByRole("checkbox", {
          name: `Select ${combination}`,
          exact: true,
        }),
      })
      .filter({
        hasNot: this.page.getByRole("checkbox", {
          name: new RegExp(`^Select (?!${escaped}$|all variants$)`),
        }),
      })
      .first();
  }

  getVariantHeaderRow(combination) {
    return this.getVariantsSection()
      .getByRole("checkbox", {
        name: `Select ${combination}`,
        exact: true,
      })
      .locator("xpath=ancestor::div[contains(@style,'cursor: pointer')][1]");
  }

  // Line under the variant name, e.g. "Size: S · Color: Red". Shown on the
  // Add, Edit and Duplicate forms.
  getVariantAttributesLabel(combination) {
    return this.getVariantHeaderRow(combination).locator(
      "[data-npf-variant-attrs]",
    );
  }

  async readVariantAttributeLabels() {
    const labels = {};
    for (const combo of await this.readVariantCombinationNames()) {
      labels[combo] = (
        await this.getVariantAttributesLabel(combo).innerText()
      )
        .replace(/\s+/g, " ")
        .trim();
    }
    return labels;
  }

  // Combination names are the values joined by "/" in attribute order, so
  // "S/Red" with ["Size", "Color"] must read "Size: S · Color: Red". Without
  // attribute names (product made by an earlier run), only the
  // "<Attribute>: <value>" shape is checked.
  async verifyVariantAttributeLabels(attributeNames = []) {
    const names = await this.readVariantCombinationNames();
    expect(names.length, "Variant rows should be shown").toBeGreaterThan(0);
    const escape = (s) => String(s).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    for (const combo of names) {
      const values = combo.split("/");
      const label = this.getVariantAttributesLabel(combo);
      await expect(
        label,
        `Variant ${combo} should show its attribute names`,
      ).toBeVisible();
      if (attributeNames.length) {
        expect(
          values.length,
          `Variant ${combo} should have one value per attribute`,
        ).toBe(attributeNames.length);
        await expect(label).toHaveText(
          values.map((v, i) => `${attributeNames[i]}: ${v}`).join(" · "),
        );
      } else {
        await expect(label).toHaveText(
          new RegExp(
            `^${values.map((v) => `[^:·]+:\\s*${escape(v)}`).join("\\s*·\\s*")}$`,
          ),
        );
      }
    }
  }

  getVariantUpcInput(combination) {
    const header = this.getVariantHeaderRow(combination);
    const card = this.getVariantCard(combination);
    return header
      .getByRole("textbox", {
        name: /UPC Generate a unique 12-digit UPC/i,
      })
      .or(card.getByPlaceholder("Scan or enter UPC"))
      .first();
  }

  getVariantCustomCodeInput(combination) {
    return this.getVariantCard(combination)
      .getByPlaceholder("Enter custom code")
      .or(this.page.getByPlaceholder("Enter custom code"))
      .locator("visible=true")
      .first();
  }

  getVariantInventoryTab(combination) {
    return this.getVariantCard(combination).getByRole("button", {
      name: "Inventory",
      exact: true,
    });
  }

  async expandVariantRow(combination) {
    const inventoryTab = this.getVariantInventoryTab(combination);
    if (await inventoryTab.isVisible().catch(() => false)) return;
    const header = this.getVariantHeaderRow(combination);
    const box = await header.boundingBox();
    await header.click({
      position: {
        x: Math.max((box?.width || 40) - 16, 8),
        y: (box?.height || 24) / 2,
      },
    });
    await expect(inventoryTab).toBeVisible({ timeout: 8_000 });
  }

  // Custom code now sits in the expanded row itself; older builds kept it
  // behind a "SKU codes" tab.
  async openVariantSkuTab(combination) {
    await this.expandVariantRow(combination);
    const skuTab = this.getVariantCard(combination).getByRole("button", {
      name: "SKU codes",
      exact: true,
    });
    if (await skuTab.isVisible().catch(() => false)) await skuTab.click();
    await expect(this.getVariantCustomCodeInput(combination)).toBeVisible({
      timeout: 8_000,
    });
  }

  async fillVariantUpc(combination, upc) {
    const input = this.getVariantUpcInput(combination);
    await expect(input).toBeVisible();
    await input.fill(String(upc));
    await input.blur();
  }

  async fillVariantCustomCode(combination, code) {
    await this.openVariantSkuTab(combination);
    const input = this.getVariantCustomCodeInput(combination);
    await input.fill(String(code));
    await expect(input).toHaveValue(String(code));
  }

  selectedAttributeValueChip(value) {
    return this.getAttributesSection()
      .getByText(value, { exact: true })
      .locator(
        "xpath=self::*[not(self::input or ancestor::button or ancestor::*[@role='button'] or ancestor::*[@role='checkbox'])]",
      );
  }

  isAttributeListResponse(res) {
    return (
      res.request().method() === "POST" &&
      res.url().includes(routes.API_URL.attributeList_URL)
    );
  }

  async verifyAddVariantsProductHeader() {
    await expect(this.backBtn).toBeVisible();
    await expect(this.newProductTitle).toBeVisible();
    await expect(this.variantsProductBadge).toBeVisible();
    await expect(this.saveProductBtn).toBeVisible();
    await expect(
      this.formHead.getByText("Single product", { exact: true }),
    ).toHaveCount(0);
  }

  async verifyVariantProductInformationSection() {
    await expect(this.productInformationHeading).toBeVisible();
    await expect(this.productNameLabel).toBeVisible();
    await expect(this.productNameInput).toBeVisible();
    await expect(this.brandLabel).toBeVisible();
    await expect(this.brandInput).toBeVisible();
    await expect(this.brandHelper).toBeVisible();
    await expect(this.tagsLabel).toBeVisible();
    await expect(this.tagsInput).toBeVisible();
    await expect(this.categoriesLabel).toBeVisible();
    await expect(this.categoriesInput).toBeVisible();
    await expect(this.unitOfMeasureInput).toHaveCount(0);
    await expect(this.manufacturerInput).toHaveCount(0);
  }

  async verifyAttributesSectionEmpty() {
    await expect(this.attributesHeading).toBeVisible();
    await expect(this.attributesHelper).toBeVisible();
    await expect(this.chooseAttributeBtn.first()).toBeVisible();
    await expect(this.fromSavedAttributesHelper.first()).toBeVisible();
    await expect(this.attributeValueInput.first()).toBeVisible();
    await expect(this.pressEnterValueHelper.first()).toBeVisible();
    await expect(this.addAnotherAttributeBtn).toBeVisible();
  }

  async verifyVariantsSectionEmpty() {
    await expect(this.variantsHeading).toBeVisible();
    await expect(
      this.getVariantsSection().getByText(
        /0 combinations generated from your attributes/i,
      ),
    ).toBeVisible();
    await expect(this.variantsEmptyHint).toBeVisible();
    await expect(this.variantCheckboxes()).toHaveCount(0);
    await expect(this.variantsProductBadge).toBeVisible();
  }

  async verifyVariantSellingChannelsSection() {
    await expect(this.sellingChannelsHeading).toBeVisible();
    await expect(this.sellingChannelsHelper).toBeVisible();
    await expect(this.posChannelBtn).toBeVisible();
    await expect(this.deliveryChannelBtn).toBeVisible();
    await expect(this.pickupChannelBtn).toBeVisible();
    await expect(this.posChannelBtn).toBeDisabled();
    await expect(this.deliveryChannelBtn).toBeDisabled();
    await expect(this.pickupChannelBtn).toBeDisabled();
  }

  async verifyNoExtraAddVariantFormElements() {
    const actualHeadings = await this.collectVisibleTexts(
      this.formBody.getByRole("heading"),
    );
    const storeCount = Number(sessionDataStorage.get("storeCount") ?? 0);
    const expectedHeadings =
      storeCount > 1
        ? ADD_VARIANT_HEADINGS.concat(OPTIONAL_ADD_SINGLE_HEADINGS)
        : ADD_VARIANT_HEADINGS;
    this.assertExactList(
      actualHeadings,
      expectedHeadings,
      "Add variant form headings",
    );

    const actualLabels = await this.collectVisibleTexts(
      this.formBody.locator("label"),
    );
    this.assertExactList(
      actualLabels,
      ADD_VARIANT_LABELS,
      "Add variant form labels",
    );

    const actualPlaceholders = await this.formBody
      .locator("input, textarea")
      .evaluateAll((els) =>
        els
          .filter((el) => el.offsetParent !== null)
          .map((el) => el.getAttribute("placeholder") ?? ""),
      );
    this.assertExactList(
      actualPlaceholders,
      ADD_VARIANT_PLACEHOLDERS,
      "Add variant form placeholders",
    );

    const actualHeaderButtons = await this.collectVisibleTexts(
      this.formHead.getByRole("button"),
    );
    this.assertExactList(
      actualHeaderButtons,
      ADD_VARIANT_HEADER_BUTTONS,
      "Add variant form header buttons",
    );

    await expect(this.pricingHeading).toHaveCount(0);
    await expect(this.productOptionsHeading).toHaveCount(0);
    await expect(this.skuCodesHeading).toHaveCount(0);
    await expect(this.vendorInfoHeading).toHaveCount(0);
  }

  async verifyAddVariantsProductFormUI() {
    await this.verifyAddVariantsProductUrl();
    await this.verifyAddVariantsProductHeader();
    await this.verifyVariantProductInformationSection();
    await this.verifyPhotosSection();
    await this.verifyDescriptionSection();
    await this.verifyAttributesSectionEmpty();
    await this.verifyVariantsSectionEmpty();
    await this.verifyCopyToStoresSection();
    await this.verifyVariantSellingChannelsSection();
    await this.verifyTaxInformationSection();
    await this.verifyRelatedProductsSection();
    await this.verifyNoExtraAddVariantFormElements();
  }

  async verifyRequiredVariantAllEmptyValidation() {
    await this.verifyAddVariantsProductUrl();
    await expect(this.productNameInput).toHaveValue("");
    await expect(this.categoriesInput).toHaveValue("");
    await this.saveProductClick();
    await this.verifyNameRequiredError();
    await this.verifyCategoriesRequiredError();
    await this.verifyAddVariantsProductUrl();
    await expect(this.newProductTitle).toBeVisible();
  }

  async selectSavedAttribute({
    preferred = ["Size", "Color", "Flavor", "Flavour"],
    exclude = [],
  } = {}) {
    await this.closeOpenList();
    const chooseBtn = this.chooseAttributeBtn.last();
    await expect(chooseBtn).toBeVisible({ timeout: 10_000 });
    const listPromise = this.page.waitForResponse(
      (res) => this.isAttributeListResponse(res),
      { timeout: 15_000 },
    );
    await chooseBtn.click();
    await this.assertHttp200IfReceived(listPromise, "attribute_list");

    const excluded = (Array.isArray(exclude) ? exclude : [exclude]).filter(
      Boolean,
    );
    // The list only shows the first few attributes without scrolling, so an
    // attribute further down (e.g. one just created) is found via the search box.
    const search = this.page.getByPlaceholder("Search attributes...");
    for (const name of preferred) {
      if (excluded.includes(name)) continue;
      const option = this.getAttributesSection().getByRole("button", {
        name,
        exact: true,
      });
      const isShown = (timeout) =>
        option
          .waitFor({ state: "visible", timeout })
          .then(() => true)
          .catch(() => false);
      let visible = await isShown(1_500);
      if (!visible && (await search.isVisible().catch(() => false))) {
        await search.fill(name);
        visible = await isShown(3_000);
        if (!visible) await search.fill("");
      }
      if (!visible) continue;
      await option.click();
      await this.closeOpenList();
      await expect(
        this.getAttributesSection().getByRole("button", {
          name,
          exact: true,
        }),
      ).toBeVisible();
      return name;
    }

    const label = await this.pickOpenListOptionNotNamed(
      excluded,
      this.getAttributesSection(),
    );
    await this.closeOpenList();
    expect(label, "Store should have a saved attribute to assign").toBeTruthy();
    return label;
  }

  async addAttributeValue(value, { inputIndex = 0 } = {}) {
    const input = this.attributeValueInput.nth(inputIndex);
    await expect(input).toBeVisible({ timeout: 10_000 });
    await input.fill(String(value));
    await input.press("Enter");
    await expect(this.selectedAttributeValueChip(value)).toBeVisible({
      timeout: 8_000,
    });
  }

  async removeAttributeValue(value) {
    const chip = this.selectedAttributeValueChip(value);
    await expect(chip).toBeVisible();
    const removeBtn = chip.locator("xpath=following-sibling::button[1]");
    await removeBtn.click();
    await expect(chip).toHaveCount(0);
  }

  async expectVariantCombinationCount(count) {
    const word = count === 1 ? "combination" : "combinations";
    await expect(
      this.getVariantsSection().getByText(
        new RegExp(`${count} ${word} generated from your attributes`, "i"),
      ),
    ).toBeVisible({ timeout: 10_000 });
    await expect(this.variantCheckboxes()).toHaveCount(count);
    if (count === 0) {
      await expect(this.variantsEmptyHint).toBeVisible();
      await expect(this.variantsProductBadge).toBeVisible();
    } else {
      await expect(this.variantsEmptyHint).toHaveCount(0);
      await expect(
        this.formHead.getByText(
          new RegExp(`Product with variants · ${count}`),
        ),
      ).toBeVisible();
    }
  }

  async readVariantCombinationNames() {
    const boxes = this.variantCheckboxes();
    const count = await boxes.count();
    const names = [];
    for (let i = 0; i < count; i++) {
      const label = (await boxes.nth(i).getAttribute("aria-label")) || "";
      names.push(label.replace(/^Select\s+/, "").trim());
    }
    return names;
  }

  async fillVariantPrice(combination, price) {
    await this.collapseVariantRow(combination);
    const input = this.getVariantRow(combination).getByRole("textbox", {
      name: "Price $",
    });
    await expect(input).toBeVisible();
    await input.fill(String(price));
    await expect(input).toHaveValue(String(price));
  }

  async fillVariantCost(combination, cost) {
    await this.collapseVariantRow(combination);
    const input = this.getVariantRow(combination).getByRole("textbox", {
      name: "Cost $",
    });
    await expect(input).toBeVisible();
    await input.fill(String(cost));
    await expect(input).toHaveValue(String(cost));
  }

  async generateVariantUpc(combination) {
    await this.collapseVariantRow(combination);
    const row = this.getVariantRow(combination);
    const upcInput = row.getByRole("textbox", {
      name: /UPC Generate a unique 12-digit UPC/i,
    });
    const generateBtn = row.getByRole("button", {
      name: "Generate a unique 12-digit UPC",
    });
    const previous = (await upcInput.inputValue()).trim();
    const hadUpc = /^\d{12}$/.test(previous);
    await generateBtn.click();
    // The replace-code prompt renders a moment after the click; when the row
    // already has a UPC it always shows, so wait for it instead of racing it.
    const askedToReplace = await this.generateNewUpcBtn
      .waitFor({ state: "visible", timeout: hadUpc ? 5_000 : 1_500 })
      .then(() => true)
      .catch(() => false);
    if (askedToReplace) {
      await this.generateNewUpcBtn.click();
      await expect(this.generateNewUpcBtn).toHaveCount(0);
    }
    await expect
      .poll(async () => (await upcInput.inputValue()).trim(), {
        timeout: 10_000,
        message: `Generate should populate a 12-digit UPC for ${combination}`,
      })
      .toMatch(/^\d{12}$/);
    if (hadUpc && askedToReplace) {
      await expect
        .poll(async () => (await upcInput.inputValue()).trim(), {
          timeout: 10_000,
          message: `Generate should replace the UPC for ${combination}`,
        })
        .not.toBe(previous);
    }
    return (await upcInput.inputValue()).trim();
  }

  async fillAllVariantPrices(price, cost) {
    const names = await this.readVariantCombinationNames();
    expect(names.length, "Variants should be generated before pricing").toBeGreaterThan(
      0,
    );
    const upcs = [];
    for (const name of names) {
      if (cost != null) await this.fillVariantCost(name, cost);
      await this.fillVariantPrice(name, price);
      upcs.push(await this.generateVariantUpc(name));
    }
    return { names, upcs };
  }

  async verifyOneAttributeOneValueGeneratesOneVariant() {
    await this.verifyAddVariantsProductUrl();
    const attribute = await this.selectSavedAttribute();
    await this.addAttributeValue("V1");
    await this.expectVariantCombinationCount(1);
    const names = await this.readVariantCombinationNames();
    expect(names).toEqual(["V1"]);
    await this.verifyVariantAttributeLabels([attribute]);
    await expect(this.getVariantRow("V1").getByRole("textbox", { name: "Price $" })).toBeVisible();
    await expect(this.getVariantRow("V1").getByRole("textbox", { name: "Cost $" })).toBeVisible();
    await expect(
      this.getVariantRow("V1").getByRole("button", {
        name: "Generate a unique 12-digit UPC",
      }),
    ).toBeVisible();
    return attribute;
  }

  async verifySecondValueGeneratesTwoVariants() {
    await this.addAttributeValue("V2");
    await this.expectVariantCombinationCount(2);
    const names = await this.readVariantCombinationNames();
    expect(names.sort()).toEqual(["V1", "V2"]);
  }

  async verifyRemovingValueUpdatesCombinations() {
    await this.removeAttributeValue("V2");
    await this.expectVariantCombinationCount(1);
    expect(await this.readVariantCombinationNames()).toEqual(["V1"]);
  }

  async verifyTwoAttributesGenerateCartesianProduct(firstAttribute) {
    await this.addAttributeValue("V2");
    await this.expectVariantCombinationCount(2);
    await this.addAnotherAttributeBtn.click();
    await expect(this.chooseAttributeBtn.last()).toBeVisible({
      timeout: 8_000,
    });
    const secondAttribute = await this.selectSavedAttribute({
      exclude: [firstAttribute],
    });
    expect(
      secondAttribute,
      "Store should have a second saved attribute for cartesian variants",
    ).toBeTruthy();
    expect(secondAttribute).not.toBe(firstAttribute);
    await this.addAttributeValue("R1", { inputIndex: 1 });
    await this.addAttributeValue("R2", { inputIndex: 1 });
    await this.expectVariantCombinationCount(4);
    const names = await this.readVariantCombinationNames();
    for (const a of ["V1", "V2"]) {
      for (const b of ["R1", "R2"]) {
        expect(
          names.some((name) => name.includes(a) && name.includes(b)),
          `Combination ${a} × ${b} should appear in variant rows`,
        ).toBeTruthy();
      }
    }
    await this.verifyVariantAttributeLabels([firstAttribute, secondAttribute]);
    return secondAttribute;
  }

  async verifyCannotAddMoreThanThreeAttributes(assigned) {
    await this.addAnotherAttributeBtn.click();
    await expect(this.chooseAttributeBtn.last()).toBeVisible({
      timeout: 8_000,
    });
    const third = await this.selectSavedAttribute({ exclude: assigned });
    expect(third, "Store should have a third saved attribute").toBeTruthy();
    await this.addAttributeValue("T1", { inputIndex: 2 });
    await this.expectVariantCombinationCount(4);
    const addVisible = await this.addAnotherAttributeBtn.isVisible().catch(
      () => false,
    );
    if (addVisible) {
      const enabled = await this.addAnotherAttributeBtn.isEnabled();
      if (enabled) {
        await this.addAnotherAttributeBtn.click();
      }
    }
    await expect(
      this.getAttributesSection().getByText("Attribute", { exact: true }),
    ).toHaveCount(3);
    await expect(this.chooseAttributeBtn).toHaveCount(0);
  }

  async verifyVariantPriceOptional() {
    await this.verifyAddVariantsProductUrl();
    const names = await this.readVariantCombinationNames();
    expect(names.length).toBeGreaterThan(0);
    const name = `Auto Var Price ${Date.now()}`;
    await this.fillProductName(name);
    await this.selectCategory("Quickadd");

    const addPromise = this.page.waitForResponse(
      (res) =>
        res.request().method() === "POST" &&
        this.isAddProductUrl(res.url()),
      { timeout: 25_000 },
    );
    await this.saveProductClick();
    // Variants have no UPC yet, so the missing-UPC prompt comes up first.
    await expect(this.page.getByText(/no UPC code/i)).toBeVisible({
      timeout: 10_000,
    });
    await this.generateAndSaveUpcBtn.click();
    const addResponse = await addPromise;
    this.assertHttp200(addResponse, "add_product");
    await expect(this.variantPriceRequiredError).toHaveCount(0);
    await expect(this.page).not.toHaveURL(/\/new-products\/add/, {
      timeout: 15_000,
    });
    await this.searchListing(name);
    await expect(
      this.getProductRow(name),
      `Variant product "${name}" should save without a price`,
    ).toBeVisible({ timeout: 15_000 });
  }

  async expectAddVariantProductRejected(errorLocator) {
    const addPromise = this.page
      .waitForResponse(
        (res) =>
          res.request().method() === "POST" &&
          this.isAddProductUrl(res.url()),
        { timeout: 5_000 },
      )
      .catch(() => null);
    await this.saveProductClick();
    await expect(errorLocator).toBeVisible({ timeout: 10_000 });
    const addResponse = await addPromise;
    if (addResponse) this.assertHttp200(addResponse, "add_product");
    await this.verifyAddVariantsProductUrl();
    await expect(this.newProductTitle).toBeVisible();
  }

  async startVariantProductWithValues(product) {
    const { name, category = "Quickadd", values = ["V1"] } = product;
    await this.reopenAddVariantsProductForm();
    await this.fillProductName(name);
    await this.selectCategory(category);
    product.attribute = await this.selectSavedAttribute();
    for (const value of values) {
      await this.addAttributeValue(value);
    }
    await this.expectVariantCombinationCount(values.length);
  }

  async verifyVariantProductNameRejectsSpecialCharacters() {
    await this.reopenAddVariantsProductForm();
    await this.verifyAddVariantsProductUrl();
    await this.assertInputStripsCharacters(
      this.productNameInput,
      "Variant product name",
      ["~", "-", "\\", ",", "/"],
      { prefix: "A", suffix: "B" },
    );
  }

  async verifyVariantUpcRejectsSpecialCharacters() {
    await this.reopenAddVariantsProductForm();
    await this.selectSavedAttribute();
    await this.addAttributeValue("V1");
    await this.expectVariantCombinationCount(1);
    await this.assertInputStripsCharacters(
      this.getVariantUpcInput("V1"),
      "Variant UPC",
      [" "],
    );
  }

  async verifyVariantCustomCodeRejectsSpecialCharacters() {
    await this.reopenAddVariantsProductForm();
    await this.selectSavedAttribute();
    await this.addAttributeValue("V1");
    await this.expectVariantCombinationCount(1);
    await this.openVariantSkuTab("V1");
    await this.assertInputStripsCharacters(
      this.getVariantCustomCodeInput("V1"),
      "Variant custom code",
      [" ", "|"],
    );
  }

  async verifyVariantAttributeValueRejectsSpecialCharacters() {
    await this.reopenAddVariantsProductForm();
    await this.selectSavedAttribute();
    await this.assertInputStripsCharacters(
      this.attributeValueInput.first(),
      "Variant attribute value",
      ["~", "-", "\\", ",", "/"],
      { prefix: "A", suffix: "B" },
    );
  }

  async verifyVariantUpcUsedAsOtherCombinationCustomCodeRejected() {
    const name = `Auto Var UpcAsCode ${Date.now()}`;
    await this.startVariantProductWithValues({ name, values: ["S", "M"] });
    await this.fillVariantCost("S", "10.00");
    await this.fillVariantPrice("S", "20.00");
    await this.fillVariantCost("M", "10.00");
    await this.fillVariantPrice("M", "20.00");
    const upc = await this.generateVariantUpc("S");
    await this.generateVariantUpc("M");
    await this.fillVariantCustomCode("M", upc);
    await this.openVariantSkuTab("M");
    await expect(
      this.page
        .getByPlaceholder("Enter custom code")
        .locator("visible=true")
        .first(),
    ).toHaveValue(upc);
    await this.expectAddVariantProductRejected(
      this.sameUpcCustomCodeError
        .or(this.duplicateUpcError)
        .or(this.duplicateCustomCodeError)
        .first(),
    );
    await this.verifyProductNotCreatedInListing(name);
  }

  async verifyVariantSameUpcAndCustomCodeRejected() {
    const name = `Auto Var SameCode ${Date.now()}`;
    await this.startVariantProductWithValues({ name, values: ["V1"] });
    await this.fillVariantPrice("V1", "20.00");
    const sharedCode = await this.generateVariantUpc("V1");
    await this.fillVariantCustomCode("V1", sharedCode);
    await this.expectAddVariantProductRejected(
      this.sameUpcCustomCodeError
        .or(this.duplicateUpcError)
        .or(this.page.getByRole("alert"))
        .first(),
    );
    await this.verifyProductNotCreatedInListing(name);
  }

  async verifyTwoVariantsCannotShareUpc() {
    const name = `Auto Var DupUpcRows ${Date.now()}`;
    const sharedUpc = `8${Date.now().toString().slice(-11)}`;
    await this.startVariantProductWithValues({ name, values: ["S", "M"] });
    await this.fillVariantCost("S", "10.00");
    await this.fillVariantPrice("S", "20.00");
    await this.fillVariantCost("M", "10.00");
    await this.fillVariantPrice("M", "20.00");
    await this.fillVariantUpc("S", sharedUpc);
    await this.fillVariantUpc("M", sharedUpc);
    const sUpc = (await this.getVariantUpcInput("S").inputValue()).trim();
    const mUpc = (await this.getVariantUpcInput("M").inputValue()).trim();
    const bothKeptDuplicate = sUpc === sharedUpc && mUpc === sharedUpc;
    await this.saveProductClick();
    await this.verifyAddVariantsProductUrl();
    if (bothKeptDuplicate) {
      await expect(
        this.duplicateUpcError
          .or(this.sameUpcCustomCodeError)
          .or(this.page.getByRole("alert"))
          .first(),
      ).toBeVisible({ timeout: 10_000 });
    } else {
      expect(
        bothKeptDuplicate,
        "Two variants should not both keep the same UPC",
      ).toBeFalsy();
      await expect(this.page.getByText(/no UPC code/i)).toBeVisible({
        timeout: 10_000,
      });
      if (await this.fillUpcMyselfBtn.isVisible().catch(() => false)) {
        await this.fillUpcMyselfBtn.click();
      }
    }
    await this.verifyProductNotCreatedInListing(name);
  }

  async verifyDuplicateVariantUpcRejected(existingUpc) {
    expect(existingUpc, "Need an existing UPC to duplicate").toBeTruthy();
    const name = `Auto Var DupUpc ${Date.now()}`;
    await this.startVariantProductWithValues({ name, values: ["V1"] });
    await this.fillVariantPrice("V1", "20.00");
    const upcCheckPromise = this.page.waitForResponse(
      (res) =>
        res.request().method() === "POST" &&
        res.url().includes(routes.API_URL.checkUpc),
      { timeout: 15_000 },
    );
    await this.fillVariantUpc("V1", existingUpc);
    await this.assertHttp200IfReceived(upcCheckPromise, "check_upc");
    await this.expectAddVariantProductRejected(
      this.duplicateUpcError.or(this.page.getByRole("alert")).first(),
    );
    await this.verifyProductNotCreatedInListing(name);
  }

  async verifyDuplicateVariantCustomCodeRejected(existingCustomCode) {
    expect(
      existingCustomCode,
      "Need an existing custom code to duplicate",
    ).toBeTruthy();
    const name = `Auto Var DupCustom ${Date.now()}`;
    await this.startVariantProductWithValues({ name, values: ["V1"] });
    await this.fillVariantPrice("V1", "20.00");
    await this.generateVariantUpc("V1");
    await this.fillVariantCustomCode("V1", existingCustomCode);
    await this.expectAddVariantProductRejected(
      this.duplicateCustomCodeError
        .or(this.sameUpcCustomCodeError)
        .or(this.page.getByRole("alert"))
        .first(),
    );
    await this.verifyProductNotCreatedInListing(name);
  }

  async addVariantProductWithoutUpcGenerateFromDialog(product) {
    const {
      name,
      category = "Quickadd",
      cost = "10.00",
      price = "20.00",
      values = ["111"],
    } = product;
    await this.startVariantProductWithValues({ name, category, values });
    const combination = values[0];
    await this.fillVariantCost(combination, cost);
    await this.fillVariantPrice(combination, price);
    await expect(this.getVariantUpcInput(combination)).toHaveValue("");

    await this.saveProductClick();
    await expect(this.page.getByText(/no UPC code/i)).toBeVisible({
      timeout: 10_000,
    });
    await expect(this.fillUpcMyselfBtn).toBeVisible();
    await expect(this.generateAndSaveUpcBtn).toBeVisible();

    const addPromise = this.page.waitForResponse(
      (res) =>
        res.request().method() === "POST" &&
        this.isAddProductUrl(res.url()),
      { timeout: 25_000 },
    );
    await this.generateAndSaveUpcBtn.click();
    let upc = "";
    await expect
      .poll(
        async () => {
          const fromInput = (
            await this.getVariantUpcInput(combination)
              .inputValue()
              .catch(() => "")
          ).trim();
          if (/^\d{12}$/.test(fromInput)) {
            upc = fromInput;
            return fromInput;
          }
          const promptText = await this.page
            .getByText(/no UPC code/i)
            .locator("xpath=ancestor::*[1]")
            .innerText()
            .catch(() => "");
          const match = promptText.match(/\b\d{12}\b/);
          upc = match ? match[0] : "";
          return upc;
        },
        {
          timeout: 15_000,
          message: "Generate & save should show a 12-digit UPC for the variant",
        },
      )
      .toMatch(/^\d{12}$/);
    product.upc = upc;

    const addResponse = await addPromise;
    this.assertHttp200(addResponse, "add_product");
    await expect(this.page).not.toHaveURL(/\/new-products\/add/, {
      timeout: 15_000,
    });
    await this.searchListing(name);
    await expect(
      this.getProductRow(name),
      `Variant product "${name}" should appear after Generate & save`,
    ).toBeVisible({ timeout: 15_000 });
  }

  async addVariantProductWithRequiredFields(product) {
    const {
      name,
      category = "Quickadd",
      cost = "10.00",
      price = "20.00",
      attributes = [{ values: ["V1"] }],
    } = product;
    await this.verifyAddVariantsProductUrl();
    await this.fillProductName(name);
    for (const cat of product.categories || [category]) {
      await this.selectCategory(cat);
    }
    if (product.brand) await this.selectBrand(product.brand);
    for (const tag of product.tags || []) await this.selectTag(tag);

    const assigned = [];
    for (let i = 0; i < attributes.length; i++) {
      if (i > 0) {
        await this.addAnotherAttributeBtn.click();
        await expect(this.chooseAttributeBtn.last()).toBeVisible({
          timeout: 8_000,
        });
      }
      const attrName = await this.selectSavedAttribute({
        preferred: attributes[i].attribute
          ? [attributes[i].attribute, "Size", "Color", "Flavor", "Flavour"]
          : ["Size", "Color", "Flavor", "Flavour"],
        exclude: assigned,
      });
      if (attributes[i].attribute) {
        expect(
          attrName,
          `Attribute "${attributes[i].attribute}" should be picked, not a fallback`,
        ).toBe(attributes[i].attribute);
      }
      assigned.push(attrName);
      const values = attributes[i].values || ["V1"];
      for (const value of values) {
        await this.addAttributeValue(value, { inputIndex: i });
      }
    }
    product.attributes = assigned.map((attribute, i) => ({
      attribute,
      values: attributes[i].values || ["V1"],
    }));

    const expectedCount = attributes.reduce(
      (total, attr) => total * (attr.values?.length || 1),
      1,
    );
    await this.expectVariantCombinationCount(expectedCount);
    await this.verifyVariantAttributeLabels(assigned);
    const priced = await this.fillAllVariantPrices(price, cost);
    product.variantNames = priced.names;
    product.upcs = priced.upcs;
    product.upc = priced.upcs[0];

    if (product.customCode || product.withCustomCode) {
      const stamp = String(Date.now()).slice(-8);
      const codes = [];
      for (let i = 0; i < priced.names.length; i++) {
        const code = product.customCode && priced.names.length === 1
          ? product.customCode
          : `VC${stamp}${i + 1}`;
        await this.fillVariantCustomCode(priced.names[i], code);
        codes.push(code);
      }
      product.customCodes = codes;
      product.customCode = codes[0];
    }

    const addPromise = this.page.waitForResponse(
      (res) =>
        res.request().method() === "POST" &&
        this.isAddProductUrl(res.url()),
      { timeout: 25_000 },
    );
    await this.saveProductClick();
    const addResponse = await addPromise;
    this.assertHttp200(addResponse, "add_product");
    await expect(this.page).not.toHaveURL(/\/new-products\/add/, {
      timeout: 15_000,
    });
    await this.searchListing(name);
    await expect(
      this.getProductRow(name),
      `Variant product "${name}" should appear in the listing after save`,
    ).toBeVisible({ timeout: 15_000 });
  }

  async verifyVariantProductInListing(product) {
    const { name, price } = product;
    const row = await this.searchCreatedProduct(name);
    await expect(row.locator("[data-prod-title]")).toHaveText(name);
    if (price) {
      await expect(row.locator("[data-prod-price]")).toContainText(
        this.formatPrice(price),
      );
    }
    await expect(this.getRowActionsToggle(row)).toBeVisible();
  }

  async ensureVariantProduct(product) {
    if (product?.name) {
      await this.searchListing(product.name);
      const existing = this.getProductRow(product.name);
      if (await existing.isVisible().catch(() => false)) return product;
    }
    await this.searchListing("Auto Var Single");
    const row = this.getProductRow("Auto Var Single");
    const visible = await row
      .waitFor({ state: "visible", timeout: 8_000 })
      .then(() => true)
      .catch(() => false);
    if (visible) {
      return {
        category: "Quickadd",
        cost: "10.00",
        price: "20.00",
        ...(product || {}),
        // Fallback product from an earlier run: its attributes are unknown.
        attributes: undefined,
        name: (await row.locator("[data-prod-title]").innerText()).trim(),
      };
    }
    const created = {
      name: `Auto Var Single ${Date.now()}`,
      category: "Quickadd",
      cost: "10.00",
      price: "20.00",
      attributes: [{ values: ["111"] }],
      customCode: `VC${Date.now().toString().slice(-8)}`,
    };
    await this.reopenAddVariantsProductForm();
    await this.addVariantProductWithRequiredFields(created);
    return created;
  }

  attributeNamesOf(product) {
    const attrs = product?.attributes || [];
    return attrs.every((a) => a?.attribute) ? attrs.map((a) => a.attribute) : [];
  }

  async firstVariantCombinationName() {
    const names = await this.readVariantCombinationNames();
    expect(
      names.length,
      "Edit/duplicate form should have variant rows",
    ).toBeGreaterThan(0);
    return names[0];
  }

  async verifyEditVariantProductHeader(name) {
    await expect(this.backBtn).toBeVisible();
    await expect(this.page.getByText(`Edit ${name}`)).toBeVisible({
      timeout: 15_000,
    });
    await expect(this.variantsProductBadge).toBeVisible();
    await expect(this.discardChangesBtn).toBeVisible();
    await expect(this.saveChangesBtn).toBeVisible();
    await expect(this.newProductTitle).toHaveCount(0);
    await expect(this.saveProductBtn).toHaveCount(0);
    await expect(
      this.formHead.getByText("Single product", { exact: true }),
    ).toHaveCount(0);
  }

  async verifyEditCannotChangeVariantType() {
    await this.verifyEditSingleProductUrl();
    await expect(this.variantsProductBadge).toBeVisible();
    await expect(this.typeTitle).toHaveCount(0);
    await expect(this.typeCards).toHaveCount(0);
    await expect(this.singleProductCard).toHaveCount(0);
    await expect(this.variantsProductCard).toHaveCount(0);
    await expect(
      this.formHead.getByRole("button", { name: /^Single product$/i }),
    ).toHaveCount(0);
    await expect(
      this.formHead.getByRole("link", { name: /^Single product$/i }),
    ).toHaveCount(0);
    await this.variantsProductBadge.click();
    await this.verifyEditSingleProductUrl();
    await expect(this.variantsProductBadge).toBeVisible();
    await expect(this.typeTitle).toHaveCount(0);
  }

  async verifyEditVariantProductFormUI(product) {
    await this.verifyEditSingleProductUrl();
    await this.verifyEditVariantProductHeader(product.name);
    await this.verifyVariantProductInformationSection();
    await this.verifyPhotosSection();
    await this.verifyDescriptionSection();
    // Edit has no Attributes section; new combinations come from "Add variants".
    await expect(this.attributesHeading).toHaveCount(0);
    await expect(this.variantsHeading).toBeVisible();
    await expect(this.addVariantsBtn).toBeVisible();
    await expect(this.variantCheckboxes()).not.toHaveCount(0);
    await this.verifyVariantAttributeLabels(this.attributeNamesOf(product));
    await expect(this.sellingChannelsHeading).toBeVisible();
    await expect(this.deliveryChannelBtn).toBeEnabled();
    await expect(this.pickupChannelBtn).toBeEnabled();
    await this.verifyTaxInformationSection();
    await this.verifyRelatedProductsSection();
    await expect(this.pricingHeading).toHaveCount(0);
  }

  async editAndSaveVariantProductFields(product) {
    await this.verifyEditSingleProductUrl();
    const combo = await this.firstVariantCombinationName();
    const stamp = Date.now();
    product.previousName = product.name;
    product.name = `Auto Var Edited ${stamp}`;
    product.price = "24.99";
    product.customCode = `VE${String(stamp).slice(-8)}`;
    product.delivery = false;
    product.pickup = true;

    await this.fillProductName(product.name);
    await this.fillVariantPrice(combo, product.price);
    product.upc = await this.generateVariantUpc(combo);
    await this.fillVariantCustomCode(combo, product.customCode);
    await this.setToggle(this.deliveryChannelBtn, false);
    await this.setToggle(this.pickupChannelBtn, true);
    product.variantNames = await this.readVariantCombinationNames();

    await expect(this.productNameInput).toHaveValue(product.name);
    await this.saveEditedProduct();
    await this.verifyVariantProductInListing(product);
  }

  async verifyEditVariantRequiredNameEmpty(product) {
    await this.verifyEditSingleProductUrl();
    await this.productNameInput.fill("");
    await expect(this.productNameInput).toHaveValue("");
    await this.saveChangesBtn.click();
    await this.verifyNameRequiredError();
    await this.verifyEditSingleProductUrl();
    await this.verifyProductStillInListing(product);
  }

  async verifyEditVariantRequiredCategoriesEmpty(product) {
    await this.verifyEditSingleProductUrl();
    await this.clearAllCategoryChips();
    await this.saveChangesBtn.click();
    await this.verifyEditSingleProductUrl();
    await this.verifyCategoriesRequiredError();
    await expect(this.nameRequiredError).toHaveCount(0);
    await this.verifyProductStillInListing(product);
  }

  async verifyEditVariantPriceOptional(product) {
    await this.verifyEditSingleProductUrl();
    const combo = await this.firstVariantCombinationName();
    const priceBox = () =>
      this.getVariantRow(combo).getByRole("textbox", { name: "Price $" });
    const originalPrice = (await priceBox().inputValue()).trim();
    await priceBox().fill("");
    await this.saveEditedProduct();
    await expect(this.variantPriceRequiredError).toHaveCount(0);
    await this.verifyProductStillInListing({ name: product.name });

    // Restore the variant price so later edit tests see the same product.
    await this.openEditSingleProduct(product.name);
    await priceBox().fill(originalPrice || product.price);
    await this.saveEditedProduct();
    await this.verifyProductStillInListing({ name: product.name });
  }

  async verifyEditVariantUpcRejectsSpecialCharacters() {
    await this.verifyEditSingleProductUrl();
    const combo = await this.firstVariantCombinationName();
    await this.assertInputStripsCharacters(
      this.getVariantUpcInput(combo),
      "Edit variant UPC",
      [" "],
    );
  }

  async verifyEditVariantCustomCodeRejectsSpecialCharacters() {
    await this.verifyEditSingleProductUrl();
    const combo = await this.firstVariantCombinationName();
    await this.openVariantSkuTab(combo);
    await this.assertInputStripsCharacters(
      this.page
        .getByPlaceholder("Enter custom code")
        .locator("visible=true")
        .first(),
      "Edit variant custom code",
      [" ", "|"],
    );
  }

  async verifyEditVariantSameUpcAndCustomCodeRejected(product) {
    await this.verifyEditSingleProductUrl();
    const combo = await this.firstVariantCombinationName();
    const sharedCode = await this.generateVariantUpc(combo);
    await this.fillVariantCustomCode(combo, sharedCode);
    await this.expectEditProductRejected(
      this.sameUpcCustomCodeError.or(this.duplicateUpcError).first(),
    );
    await this.verifyProductStillInListing(product);
  }

  async verifyEditVariantDiscardChangesRestoresFields(product) {
    await this.verifyEditSingleProductUrl();
    const originalName = (await this.productNameInput.inputValue()).trim();
    const combo = await this.firstVariantCombinationName();
    const originalPrice = (
      await this.getVariantRow(combo)
        .getByRole("textbox", { name: "Price $" })
        .inputValue()
    ).trim();
    expect(originalName).toBe(product.name);

    const dirtyName = `Temp Var Discard ${Date.now()}`;
    await this.fillProductName(dirtyName, { assertAvailable: false });
    await this.fillVariantPrice(combo, "11.11");

    await this.discardChangesBtn.click();
    await this.confirmDiscardChangesIfAsked();
    await this.reopenEditIfLeftForm(originalName);
    await expect(this.productNameInput).toHaveValue(originalName, {
      timeout: 10_000,
    });
    await expect(
      this.getVariantRow(combo).getByRole("textbox", { name: "Price $" }),
    ).toHaveValue(originalPrice);
  }

  async verifyEditVariantUnsavedLeaveStayThenDiscard(product) {
    await this.verifyEditSingleProductUrl();
    const originalName = product.name;
    const dirtyName = `Temp Var Leave ${Date.now()}`;
    const combo = await this.firstVariantCombinationName();
    await this.fillProductName(dirtyName, { assertAvailable: false });
    await this.fillVariantPrice(combo, "12.12");

    await this.backBtn.click();
    await this.stayOnUnsavedLeaveDialog();
    await this.verifyEditSingleProductUrl();
    await expect(this.productNameInput).toHaveValue(dirtyName);

    await this.productsMenuLink.click();
    const askedToLeave = await this.discardChangesDialogTitle
      .waitFor({ state: "visible", timeout: 3_000 })
      .then(() => true)
      .catch(() => false);
    if (askedToLeave) await this.discardAndLeaveBtn.click();
    await expect(this.page).not.toHaveURL(/\/new-products\/edit\//, {
      timeout: 15_000,
    });
    await this.searchListing(originalName);
    await expect(this.getProductRow(originalName)).toBeVisible({
      timeout: 15_000,
    });
    await expect(this.getProductRow(dirtyName)).toHaveCount(0);
  }

  async verifyEditVariantGenerateUpcKeepThenReplace(product) {
    await this.verifyEditSingleProductUrl();
    const combo = await this.firstVariantCombinationName();
    const upcInput = this.getVariantUpcInput(combo);
    const original = (await upcInput.inputValue()).trim();
    expect(original, "Edit variant should already have a UPC").toMatch(
      /^\d{12}$/,
    );
    const generateBtn = this.getVariantRow(combo).getByRole("button", {
      name: "Generate a unique 12-digit UPC",
    });
    await generateBtn.click();
    await expect(this.keepCurrentUpcBtn).toBeVisible({ timeout: 5_000 });
    await this.keepCurrentUpcBtn.click();
    await expect(upcInput).toHaveValue(original);
    product.upc = await this.generateVariantUpc(combo);
    expect(product.upc).not.toBe(original);
  }

  async captureSourceUniqueVariantFields(product) {
    await this.verifyEditSingleProductUrl();
    const name = (await this.productNameInput.inputValue()).trim();
    if (name) product.name = name;
    const names = await this.readVariantCombinationNames();
    product.variantNames = names;
    if (!names.length) return;
    product.variantAttributeLabels = await this.readVariantAttributeLabels();
    const upc = (await this.getVariantUpcInput(names[0]).inputValue()).trim();
    if (upc) product.upc = upc;
    const price = (
      await this.getVariantRow(names[0])
        .getByRole("textbox", { name: "Price $" })
        .inputValue()
    ).trim();
    if (price) product.price = price;
    if (product.customCode) return;
    await this.openVariantSkuTab(names[0]);
    const custom = (
      await this.getVariantCustomCodeInput(names[0]).inputValue()
    ).trim();
    if (custom) product.customCode = custom;
  }

  async openDuplicateVariantFromSource(product) {
    await this.openEditSingleProduct(product.name);
    await this.captureSourceUniqueVariantFields(product);
    await this.openDuplicateFromEdit();
  }

  async ensureUniqueVariantCodesOnDuplicateForm() {
    const names = await this.readVariantCombinationNames();
    const stamp = Date.now().toString().slice(-8);
    for (let i = 0; i < names.length; i++) {
      await this.generateVariantUpc(names[i]);
      await this.fillVariantCustomCode(names[i], `VU${stamp}${i + 1}`);
    }
  }

  async verifyDuplicateVariantClearsUniqueFields(source) {
    const copyName = (await this.productNameInput.inputValue()).trim();
    expect(
      copyName,
      "Duplicate variant form should not keep the original product name",
    ).not.toBe(source.name);
    const names = await this.readVariantCombinationNames();
    expect(names.length).toBeGreaterThan(0);
    for (const combo of names) {
      const copyUpc = (
        await this.getVariantUpcInput(combo).inputValue()
      ).trim();
      if (source.upc) {
        expect(
          copyUpc,
          "Duplicate variant form should not reuse the original UPC",
        ).not.toBe(source.upc);
      }
    }
    if (source.customCode) {
      await this.openVariantSkuTab(names[0]);
      const copyCustom = (
        await this.getVariantCustomCodeInput(names[0]).inputValue()
      ).trim();
      expect(
        copyCustom,
        "Duplicate variant form should not reuse the original custom code",
      ).not.toBe(source.customCode);
    }
  }

  async verifyDuplicateVariantCopiesCombinations(source) {
    const names = await this.readVariantCombinationNames();
    expect(names.length).toBeGreaterThan(0);
    if (Array.isArray(source.variantNames) && source.variantNames.length) {
      expect(names.sort()).toEqual([...source.variantNames].sort());
    }
    await this.verifyVariantAttributeLabels(this.attributeNamesOf(source));
    if (source.variantAttributeLabels) {
      expect(
        await this.readVariantAttributeLabels(),
        "Duplicate should show the same attribute names as the source",
      ).toEqual(source.variantAttributeLabels);
    }
    if (source.price) {
      const price = (
        await this.getVariantRow(names[0])
          .getByRole("textbox", { name: "Price $" })
          .inputValue()
      ).trim();
      expect(price).toBe(String(Number(source.price).toFixed(2)));
    }
    await expect(
      this.selectedCategoryChip(source.category || "Quickadd"),
    ).toBeVisible();
  }

  // --- Attribute ↔ product integration ---

  async verifyProductAttributesOnEditForm({
    name,
    attributes,
    previousAttributes = [],
    unchanged,
  }) {
    await this.openEditSingleProduct(name);
    await expect(this.productNameInput).toHaveValue(name, { timeout: 15_000 });
    await this.verifyVariantAttributeLabels(attributes);
    const labels = Object.values(await this.readVariantAttributeLabels());
    for (const old of previousAttributes) {
      expect(
        labels.some((l) => l.split(" · ").some((p) => p.startsWith(`${old}:`))),
        `Product "${name}" should no longer show old attribute "${old}"`,
      ).toBeFalsy();
    }
    if (unchanged) await this.expectProductFieldsUnchanged(unchanged);
    await this.returnToProductsList();
  }

  async verifyDuplicateKeepsAttributes(source, attributes) {
    await this.openDuplicateVariantFromSource(source);
    await this.verifyVariantAttributeLabels(attributes);
    expect(
      await this.readVariantAttributeLabels(),
      `Duplicate of "${source.name}" should show the same attribute names`,
    ).toEqual(source.variantAttributeLabels);
    expect(await this.readVariantCombinationNames()).toEqual(
      source.variantNames,
    );
    await this.returnToProductsList();
  }

  // "Add variants" on the edit form adds a "New variant" card that asks for
  // one value per attribute, each field labelled with the attribute name.
  async verifyAddVariantAsksForAttributes(product, attributes) {
    await this.openEditSingleProduct(product.name);
    await this.addVariantsBtn.click();
    await expect(
      this.getVariantsSection()
        .getByText("New variant", { exact: true })
        .first(),
    ).toBeVisible({ timeout: 10_000 });
    for (const attr of attributes) {
      const escaped = attr.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
      await expect(
        this.getVariantsSection()
          .getByText(new RegExp(`^${escaped}\\s*\\*?$`))
          .first(),
        `New variant card should ask for a value of "${attr}"`,
      ).toBeVisible();
    }
    await this.returnToProductsList();
  }

  async verifyAttributeInPicker(name, shouldExist) {
    await this.reopenAddVariantsProductForm();
    await this.closeOpenList();
    await this.chooseAttributeBtn.last().click();
    const search = this.page.getByPlaceholder("Search attributes...");
    await expect(search).toBeVisible({ timeout: 10_000 });
    await search.fill(name);
    const option = this.getAttributesSection().getByRole("button", {
      name,
      exact: true,
    });
    if (shouldExist) {
      await expect(
        option,
        `Attribute "${name}" should be in the attribute picker`,
      ).toBeVisible({ timeout: 8_000 });
    } else {
      // Give the filtered list a moment before asserting it is absent.
      await this.page.waitForTimeout(1_000);
      await expect(
        option,
        `Attribute "${name}" should not be in the attribute picker`,
      ).toHaveCount(0);
    }
    await search.fill("");
    await this.closeOpenList();
    await this.returnToProductsList();
  }

  async verifyNoAttributesListingFilter() {
    await this.returnToProductsList();
    await expect(this.brandsFilter).toBeVisible();
    await expect(
      this.page.getByRole("button", { name: /^Attributes?$/i }),
      "Products listing has no Attributes filter",
    ).toHaveCount(0);
  }

  async verifyDuplicateVariantDoesNotChangeOriginal(source) {
    await this.returnToProductsList();
    await this.verifyVariantProductInListing(source);
  }

  async verifyDuplicateVariantCannotSaveWithOriginalName(source) {
    await this.openDuplicateVariantFromSource(source);
    await this.fillProductName(source.name, { assertAvailable: false });
    await this.ensureUniqueVariantCodesOnDuplicateForm();
    await this.expectDuplicateProductRejected(
      this.duplicateNameError.or(this.page.getByRole("alert")).first(),
    );
    await this.returnToProductsList();
    await this.searchListing(source.name);
    await expect(this.getProductRow(source.name)).toBeVisible({
      timeout: 15_000,
    });
  }

  async verifyDuplicateVariantCannotSaveWithOriginalUpc(source) {
    await this.openDuplicateVariantFromSource(source);
    expect(source.upc, "Need the source variant UPC").toBeTruthy();
    const copyName = `Auto Var DupUpc ${Date.now()}`;
    await this.fillProductName(copyName);
    const combo = await this.firstVariantCombinationName();
    await this.fillVariantUpc(combo, source.upc);
    await this.expectDuplicateProductRejected(
      this.duplicateUpcError.or(this.page.getByRole("alert")).first(),
    );
    await this.assertDuplicateDidNotCreate(copyName, source);
  }

  async verifyDuplicateVariantCannotSaveWithOriginalCustomCode(source) {
    await this.openDuplicateVariantFromSource(source);
    expect(
      source.customCode,
      "Need the source variant custom code",
    ).toBeTruthy();
    const copyName = `Auto Var DupCc ${Date.now()}`;
    await this.fillProductName(copyName);
    const combo = await this.firstVariantCombinationName();
    await this.generateVariantUpc(combo);
    await this.fillVariantCustomCode(combo, source.customCode);
    await this.expectDuplicateProductRejected(
      this.duplicateCustomCodeError
        .or(this.sameUpcCustomCodeError)
        .or(this.page.getByRole("alert"))
        .first(),
    );
    await this.assertDuplicateDidNotCreate(copyName, source);
  }

  async saveDuplicateVariantAsNewProduct(source) {
    await this.openDuplicateVariantFromSource(source);
    const stamp = Date.now();
    const copy = {
      name: `Auto Var Dup ${stamp}`,
      category: source.category || "Quickadd",
      cost: source.cost || "10.00",
      price: source.price || "20.00",
    };
    await this.fillProductName(copy.name);
    await this.ensureUniqueVariantCodesOnDuplicateForm();
    const combo = await this.firstVariantCombinationName();
    copy.customCode = `VD${String(stamp).slice(-8)}`;
    await this.fillVariantCustomCode(combo, copy.customCode);
    copy.upc = (await this.getVariantUpcInput(combo).inputValue()).trim();
    const addPromise = this.page.waitForResponse(
      (res) =>
        res.request().method() === "POST" &&
        this.isAddProductUrl(res.url()),
      { timeout: 25_000 },
    );
    await this.saveProductClick();
    const addResponse = await addPromise;
    this.assertHttp200(addResponse, "add_product");
    await expect(this.page).not.toHaveURL(/\/new-products\/duplicate\//, {
      timeout: 15_000,
    });
    await this.verifyVariantProductInListing(copy);
    await this.verifyVariantProductInListing(source);
    return copy;
  }

  async cancelAddProductTypeDialog() {
    await this.cancelTypeDialogBtn.click();
    await expect(this.addProductTypeDialog).toBeHidden({ timeout: 10_000 });
  }

  async columnHeadersDisplay() {
    await expect(this.productColumn).toBeVisible();
    await expect(this.availabilityColumn).toBeVisible();
    await expect(this.priceColumn).toBeVisible();
  }

  async verifyEmptyCatalogState() {
    await expect(this.emptyStateTitle).toBeVisible();
    await expect(this.emptyStateBody).toBeVisible();
    await expect(this.addFirstProductBtn).toBeVisible();
    await expect(this.productRows).toHaveCount(0);
  }

  async verifyProductListOrEmptyState() {
    const apiCount = sessionDataStorage.get("product_APIcount") ?? 0;
    if (apiCount === 0) {
      await this.verifyEmptyCatalogState();
      return;
    }
    await this.productRowsDisplay();
  }

  async productRowsDisplay() {
    await expect(this.productRows.first()).toBeVisible({ timeout: 15_000 });
    const rowCount = await this.productRows.count();
    expect(rowCount).toBeGreaterThan(0);
    await expect(this.showActionsBtns.first()).toBeVisible();
  }

  async verifyProductsPageUIElements() {
    await this.productsHeadingDisplay();
    await this.loadedCountDisplay();
    await this.searchBarDisplay();
    await this.addProductBtnDisplay();
    await this.filtersDisplay();
    await this.onlineOrderingDisplay();
    await this.sortBtnDisplay();
    await this.columnHeadersDisplay();
    await this.verifyProductListOrEmptyState();
  }

  // ---------------------------------------------------------------------------
  // Fixed test products used by other modules
  // ---------------------------------------------------------------------------

  async openProductsPage() {
    const { webBaseUrl } = require("../utilities/baseUrl");
    await this.page.goto(`${webBaseUrl}/merchants/inventory/new-products`, {
      waitUntil: "domcontentloaded",
    });
    await this.verifyProductsPageLoaded();
    await this.waitForCatalogIdle();
  }

  // The product with exactly this name from the Products_list search, or
  // null. Items carry `id` and the category id in `cotegory`.
  async findProductByTitle(name) {
    await this.openProductsPage();
    const response = await this.searchListing(name);
    const body = response ? await response.json().catch(() => null) : null;
    const items = Array.isArray(body) ? body : body?.result ?? body?.data ?? [];
    return (
      items.find((p) => p.title === name && String(p.is_deleted) !== "1") ??
      null
    );
  }

  // A product kept in the store for other tests: found by name, or added once
  // with the store's default tax (DefaultTax) when it is missing. Returns
  // { productId, categoryId }.
  async findOrCreateTaxedProduct({
    name,
    category = "Quickadd",
    cost = "10.00",
    price = "20.00",
  }) {
    let product = await this.findProductByTitle(name);
    if (!product) {
      await this.addProductBtnClick();
      await this.selectSingleProductType();
      await this.continueAddProductType();
      await this.verifyAddSingleProductUrl();
      await this.fillProductName(name);
      await this.selectCategory(category);
      await this.generateUpc();
      await this.fillCost(cost);
      await this.fillPrice(price);
      // New products get DefaultTax; keep it.
      await expect(this.defaultTaxName).toBeVisible();

      const addPromise = this.page.waitForResponse(
        (res) =>
          res.request().method() === "POST" && this.isAddProductUrl(res.url()),
        { timeout: 20_000 },
      );
      await this.saveProductClick();
      this.assertHttp200(await addPromise, "add_product");
      await expect(this.page).not.toHaveURL(/\/new-products\/add/, {
        timeout: 15_000,
      });
      console.log(`Added taxed test product "${name}"`);

      // The search list can lag a little behind the save.
      await expect
        .poll(async () => (product = await this.findProductByTitle(name)), {
          timeout: 120_000,
          intervals: [5_000, 10_000, 20_000],
          message: `"${name}" in the product list`,
        })
        .not.toBeNull();
    }
    return { productId: String(product.id), categoryId: String(product.cotegory) };
  }

  // A product with variants kept in the store for other tests: found by name,
  // or added once with the given variant values (first saved attribute, e.g.
  // Size). Returns { productId, categoryId }.
  async findOrCreateVariantProduct({ name, values = ["S", "M"], price = "20.00" }) {
    let product = await this.findProductByTitle(name);
    if (!product) {
      await this.addProductBtnClick();
      await this.selectVariantsProductType();
      await this.continueAddProductType();
      await this.addVariantProductWithRequiredFields({ name, price, attributes: [{ values }] });
      console.log(`Added variant test product "${name}"`);
      await expect
        .poll(async () => (product = await this.findProductByTitle(name)), {
          timeout: 120_000,
          intervals: [5_000, 10_000, 20_000],
          message: `"${name}" in the product list`,
        })
        .not.toBeNull();
    }
    return { productId: String(product.id), categoryId: String(product.cotegory) };
  }
}

module.exports = { Products };
