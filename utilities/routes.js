const {
  webBaseUrl,
  apiCiBaseUrl,
  apiNodeBaseUrl,
  reportBaseUrl,
  elasticsearchBaseUrl,
} = require("./baseUrl");

// The old api-ci endpoints are now served by api-node under /ci/ (the app no
// longer calls api-ci at all).
const apiCi = (path) => `${apiNodeBaseUrl}/ci/${path}`;
const apiNode = (path) => `${apiNodeBaseUrl}/${path}`;
const page = (path) => `${webBaseUrl}${path}`;
const reportAPI = (path) => `${reportBaseUrl}/${path}`;
const elasticsearch = (path) => `${elasticsearchBaseUrl}/${path}`;

module.exports = {
  webBaseUrl,
  apiCiBaseUrl,
  apiNodeBaseUrl,
  reportBaseUrl,
  elasticsearchBaseUrl,

  main_URL: {
    live_URL: page("/merchants/login"),
    QA_URL: page("/merchants/dashboard"),
  },

  API_URL: {
    login: apiNode("ci/LoginApiReact/create_session"),
    chkMerchant: apiNode("ci/LoginApiReact/chk_merchant"),
    preset_URL: apiNode("permission/get_permission_preset_by_id"),
    main_preset_URL: apiNode("permission/get_permission_preset"),
    employeeList_URL: apiCi("Store_setting_react_api/employee_list_v2"),
    deleteEmployeeList_URL: apiCi(
      "Store_setting_react_api/deleted_employee_list",
    ),
    managerStore_URL: apiNode("ci/Store_setting_react_api/getManagerStores"),
    deleteEmployee_URL: apiCi("Store_setting_react_api/delete_employee"),
    addEmployee_URL: apiCi("Store_setting_react_api/addEdit_employee"),
    employeeById_URL: apiCi("Store_setting_react_api/getEmployeeByEmpid"),
    employeeListAll_URL: apiCi("Store_setting_react_api/employee_list"),
    forverDeleteEmployee_URL: apiCi(
      "Store_setting_react_api/forever_delete_employee",
    ),
    restoreEmployee_URL: apiCi("Store_setting_react_api/restore_employee"),
    resetPasswordSend_URL: apiCi("LoginApiReact/reset_password_send"),
    brand_URL: apiNode("ci/Product_api_react/list_brand_tag"),
    addBrandQA: apiCi("Product_api_react/add_brand_tag"),
    updateBrandQA: apiCi("Product_api_react/update_brand_tag"),
    deleteBrandQA: apiCi("Product_api_react/delete_brand_tag"),
    attributeList_URL: apiNode("ci/Varient_react_api/varients_list"),
    addAttributeQA: apiCi("Varient_react_api/add_varient"),
    vendorList_URL: apiNode("Vendor_api_new/vendor_list"),
    addVendor_URL: apiNode("Vendor_api_new/create_vendor"),
    updateVendor_URL: apiNode("Vendor_api_new/update_vendor"),
    deleteVendor_URL: apiNode("Vendor_api_new/delete_vendor"),
    assignProductVendor: apiNode("ci/Product_api_react/assign_product_vendors"),
    deleteProductVendor: apiCi("Product_api_react/delete_product_vendor"),
    assignPreferredVendor: apiNode("ci/Product_api_react/assign_preferred_vendor"),
    saveProductVendorCosts: apiNode("ci/Product_api_react/save_vendor_list"),
    getStoresManagement: apiNode("ci/Store_setting_react_api/getManagerStores"),
    dashboardAPI: reportAPI("api/reports/dashboard"),
    revenueDataAPI: reportAPI("api/reports/revenue_data_api"),
    totalTransaction: reportAPI("api/reports/sales_count_api"),
    customerCountAPI: reportAPI("api/reports/customer_count_api"),
    grossProfitAPI: reportAPI("api/reports/gross_profit_api"),
    avgSalesValueAPI: reportAPI("api/reports/avg_sales_value"),
    avgItemSaleAPI: reportAPI("api/reports/avg_item_sale"),
    discountAmountAPI: reportAPI("api/reports/discount_api_new"),
    discountPercentAPI: reportAPI("api/reports/discount_in_per_api_new"),
    topProductSoldAPI: reportAPI("api/reports/top_sold_products"),
    recentOrder: reportAPI("api/reports/get-recent-activity"),
    outletReportAPI: reportAPI("api/reports/revenue_data_outlet_report"),
    storeSalesCountAPI: reportAPI("api/reports/store_sales_count_api"),
    customerCountStoreReportAPI: reportAPI(
      "api/reports/customer_count_store_report",
    ),
    storeGrossProfitAPI: reportAPI("api/reports/store_gross_profit_api"),
    avgSaleValueReportAPI: reportAPI("api/reports/avg_sale_value_report"),
    avgItemSaleReportAPI: reportAPI("api/reports/avg_item_sale_report"),
    storeDiscountedReportAPI: reportAPI("api/reports/store_discounted_report"),
    salesByHour: apiCi("Sale_summary_api/sale_by_hour_new"),
    system_access: apiNode("ci/api/SettingsReact_api/system_access"),
    featureAnnouncement: apiNode(
      "ci/Feature_announcements_api/show_feature_announcements",
    ),
    productList_URL: elasticsearch("Product_api_react/Products_list"),
    categoryList_URL: elasticsearch("InventoryReportPk/category_list"),
    checkProductTitle: apiCi("Product_api_react/check_productTitle"),
    formCategoryList_URL: apiNode("ci/Categoryapi/category_list"),
    taxList_URL: "tax_list",
    addProduct: apiCi("Product_api_react/add_product"),
    updateProduct: apiCi("Product_api_react/edit_produt"),
    productShowStatusUpdate: apiCi(
      "Product_api_react/product_show_status_update",
    ),
    getProductDataById: apiNode("ci/Product_api_react/get_productdata_ById"),
    checkUpc: apiCi("Product_api_react/check_upc"),
    deleteProduct: apiCi("Product_api_react/delete_product"),
    addCategory_URL: apiCi("CategoryReactapi/addnewcolln"),
    updateCategory_URL: apiCi("CategoryReactapi/updateCategory"),
    deleteCategory_URL: apiCi("CategoryReactapi/delete_category"),
    addCategoryFromProduct_URL: apiCi("Categoryapi/add_category"),
    onlineStoreCategories_URL: apiNode(
      "ci/FindstoreReact/merchant_store_and_category",
    ),
    lotteryList_URL: apiNode("product/lottery"),
    // Lottery add/edit save through the product APIs (is_lottery=1); delete
    // goes through api-node, not the api-ci deleteProduct route.
    lotteryDelete_URL: apiNode("ci/Product_api_react/delete_product"),
    poList_URL: apiNode("new_purchase_orders_api/new_purchase_orders_list"),
    poTabCounts_URL: apiNode(
      "new_purchase_orders_api/new_purchase_orders_list_count",
    ),
    poKpiCounts_URL: apiNode("new_purchase_orders_api/new_purchase_orders_count"),
    poGenerateNumber_URL: apiNode("new_purchase_orders_api/generate_po_number"),
    poAdd_URL: apiNode("new_purchase_orders_api/add_new_purchase_order"),
    poAddAndReceive_URL: apiNode(
      "new_purchase_orders_api/add_and_receive_new_purchase_order",
    ),
    poUpdate_URL: apiNode(
      "new_purchase_orders_api/update_new_purchase_order_items",
    ),
    poReceive_URL: apiNode("new_purchase_orders_api/receive_new_purchase_order"),
    poVoid_URL: apiNode("new_purchase_orders_api/void_new_purchase_order"),
    poDelete_URL: apiNode("new_purchase_orders_api/delete_new_purchase_order"),
    stocktakeSave_URL: apiCi("Stocktake_react_api/create_update_stocktake"),
    poDetails_URL: apiNode("new_purchase_orders_api/new_purchase_order_details"),
    poAutoList_URL: apiNode("ci/Purchase_ordersReactApi/auto_po_list"),
    saveInstantPo_URL: apiNode("ci/Product_api_react/save_instant_po"),
    bulkInstantPo_URL: apiNode("ci/Product_api_react/bulk_instant_po"),
    instantPoReport_URL: apiNode("ci/InventoryReportPk/instant_po_activity_report"),
    stocktakeReport_URL: apiNode("ci/InventoryReportPk/stocktake_list"),
    stocktakeAppList_URL: apiNode("StocktakeNewUI/stocktake_list"),
  },

  //   QA_URL: {
  //     brand_URL: apiNode("ci/Product_api_react/list_brand_tag"),
  //     addBrandQA: apiCi("Product_api_react/add_brand_tag"),
  //     updateBrandQA: apiCi("Product_api_react/update_brand_tag"),
  //     deleteBrandQA: apiCi("Product_api_react/delete_brand_tag"),
  //     attributeList_URL: apiCi("Varient_react_api/varients_list"),
  //     addAttributeQA: apiCi("Varient_react_api/add_varient"),
  //   },

  page_URL: {
    login: page("/merchants/login"),
    dashboard: page("/merchants/dashboard"),
    forgot_password: page("/merchants/forgot-password"),
    products: page("/merchants/inventory/new-products"),
    products_add_single: page(
      "/merchants/inventory/new-products/add?type=single",
    ),
    products_add_variants: page(
      "/merchants/inventory/new-products/add?type=variants",
    ),
    categories: page("/merchants/inventory/category"),
    lottery: page("/merchants/inventory/lottery"),
    lottery_add: page("/merchants/inventory/lottery/add-lottery"),
    purchaseOrders: page("/merchants/purchase-order"),
    purchaseOrder_add: page("/merchants/purchase-order/add"),
    instantPoReport: page("/merchants/store-reporting/inventory-report/instant-activity"),
    stocktakeHistoryReport: page("/merchants/store-reporting/inventory-report/stocktake-history-report"),
    stocktakeApp: page("/merchants/stocktake-app"),
  },
};
