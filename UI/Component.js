sap.ui.define([
  "sap/ui/core/UIComponent",
  "sap/ui/Device",
  "sap/ui/model/json/JSONModel",
  "./model/models",
  "./controller/ListSelector",
  "./controller/ErrorHandler",
  "sap/m/MessageBox",
  "sap/m/FormattedText",
  "sap/ui/model/resource/ResourceModel"
  ], function (UIComponent, Device, JSONModel, models, ListSelector, ErrorHandler, MessageBox, FormattedText, ResourceModel) {
  "use strict";

  return UIComponent.extend("au.gov.defence.roman.zfss.appr.Component", {

    metadata : {
      manifest : "json"
    },


  setDisableModel: function(){
    if(sap.ui.getCore().getModel("disableModel")){
      this.setModel(sap.ui.getCore().getModel("disableModel"), "disableModel");
      return;
    }

    var oModel = this.getModel("searchHelpModel")
    if (!oModel) {
      oModel = new sap.ui.model.odata.v2.ODataModel("/sap/opu/odata/sap/ZEDM_SEARCHHELP_SRV", {
        useBatch: false,
        defaultCountMode: sap.ui.model.odata.CountMode.Inline
      });
    }
    oModel.metadataLoaded().then(function() {
      var aFilters = [];
      aFilters.push(new sap.ui.model.Filter("DataType", sap.ui.model.FilterOperator.EQ, "DisableFlag"));
      aFilters = [new sap.ui.model.Filter({
        filters: aFilters,
        and: false
      })];

      var mParameters = {
        method: "GET",
        filters: aFilters,
        success: function(oData) {
          var obj = oData.results;
          var bFlag = false, bAtcFlag = false;
          var sText = "", sTitle = "";

          for (var i in obj) {
            if (obj[i].DataType === "DisableFlag") {
              if(obj[i].Key === "MyFiDisabled"){
                bFlag = [true, "True", "true", "TRUE"].indexOf(obj[i].Value) > -1 ;
              }
              if(obj[i].Key === "DisabledText"){
                sText = obj[i].Value;
              }
              if(obj[i].Key === "DisabledTitle"){
                sTitle = obj[i].Value;
              }
              if(obj[i].Key === "AtcDisabled"){
                bAtcFlag = [true, "True", "true", "TRUE"].indexOf(obj[i].Value) > -1 ;
              }
            }
          }
          this.setModel(new sap.ui.model.json.JSONModel({DisableFlag: bFlag, DisableText: sText, AtcDisableFlag: bAtcFlag}), "disableModel");
        }.bind(this)
      };
      oModel.read("/RefDataSet", mParameters);
    }.bind(this));
  },

  /**
   * The component is initialized by UI5 automatically during the startup of the app and calls the init method once.
   * In this method, the device models are set and the router is initialized.
   * @public
   * @override
   */
  init : function () {
    this.setDisableModel();

      this.oListSelector = new ListSelector();
      this._oErrorHandler = new ErrorHandler(this);

      // set the device model
      this.setModel(models.createDeviceModel(), "device");

      // call the base component's init function and create the App view
      UIComponent.prototype.init.apply(this, arguments);

      // create the views based on the url/hash
      this.getRouter().initialize();

      // register SSP app
      jQuery.sap.registerModulePath("fss.ssp", "/sap/bc/ui5_ui5/sap/zfss_ssp/");
      jQuery.sap.registerModulePath("au.gov.defence.roman.zfss.dtmo", "/sap/bc/ui5_ui5/sap/zfss_dtmo/");
      jQuery.sap.registerModulePath("au.gov.defence.roman.zfss.payment", "/sap/bc/ui5_ui5/sap/zfss_pay/");
      jQuery.sap.registerModulePath("au.gov.defence.roman.zfss.atc", "/sap/bc/ui5_ui5/sap/zfss_atc/");

      // app SSP app style sheet
      var sModelPath = $.sap.getModulePath("fss.ssp");
      jQuery.sap.includeStyleSheet(sModelPath + "/css/style.css");

      var util = sap.ui.requireSync("fss/ssp/model/util");

      var sspI18nModel = new ResourceModel({
        bundleName: "fss.ssp.i18n.i18n"
      });
      util.loadDropDowns(this, sspI18nModel);

      // VH Dialogs
      this.vhDialogs = {};

      // in FLP (FIORI launchpad)
      var bInFLP = false;
      if (sap.ushell && sap.ushell.Container && sap.ushell.Container.getService) {
        bInFLP = true;
      } else {
        // load user only in standalone (i.e. not FLP)
        this.setModel(new JSONModel(), "userModel");
        this.loadUser();
      }

      // component Model
      var oComponentModel = new JSONModel({
        inFLP: bInFLP
      });
      this.setModel(oComponentModel, "componentModel");

      // register FSS app
      jQuery.sap.registerModulePath("au.gov.defence.roman.zfss.myfi", "/sap/bc/ui5_ui5/sap/zfss_reimb/");

      // metadata failed
      this.metadataFailed().then(function() {
        var sText = this.getModel("i18n").getResourceBundle().getText("noAuth");
        MessageBox.error(new FormattedText("", { htmlText: sText }), {
          title: this.getModel("i18n").getResourceBundle().getText("noAuthTitle"),
          initialFocus: null,
          onClose: function(sAction) {
            history.go(-1);
          }
        });
      }.bind(this));

      this.setModel(new JSONModel({isSsp: false}), "sspIndicatorModel");
    },

    /**
     * return metadataFailed promise (workaround because there isn't a standard one)
     */
    metadataFailed : function() {
      var oModel = this.getModel();
      if (oModel.isMetadataLoadingFailed()) {
        return Promise.resolve();
      } else {
        return new Promise(function(resolve) {
          oModel.attachEventOnce("metadataFailed", resolve);
        });
      }
    },

    /**
     *
     */
    loadUser: function(){
      var oModel = this.getModel("searchHelpModel");

      oModel.read("/Users", {
        success: function(oData) {
          if (oData.results) {
            this.getModel("userModel").setData(oData.results[0]);
          }
        }.bind(this)
      });

    },

    /**
     * The component is destroyed by UI5 automatically.
     * In this method, the ListSelector and ErrorHandler are destroyed.
     * @public
     * @override
     */
    destroy : function () {
      this.oListSelector.destroy();
      this._oErrorHandler.destroy();
      // call the base component's destroy function
      UIComponent.prototype.destroy.apply(this, arguments);
    },

    /**
     * This method can be called to determine whether the sapUiSizeCompact or sapUiSizeCozy
     * design mode class should be set, which influences the size appearance of some controls.
     * @public
     * @return {string} css class, either 'sapUiSizeCompact' or 'sapUiSizeCozy' - or an empty string if no css class should be set
     */
    getContentDensityClass : function() {
      if (this._sContentDensityClass === undefined) {
        // check whether FLP has already set the content density class; do nothing in this case
        // eslint-disable-next-line sap-no-proprietary-browser-api
        if (document.body.classList.contains("sapUiSizeCozy") || document.body.classList.contains("sapUiSizeCompact")) {
          this._sContentDensityClass = "";
        } else if (!Device.support.touch) { // apply "compact" mode if touch is not supported
          this._sContentDensityClass = "sapUiSizeCompact";
        } else {
          // "cozy" in case of touch support; default for most sap.m controls, but needed for desktop-first controls like sap.ui.table.Table
          this._sContentDensityClass = "sapUiSizeCozy";
        }
      }
      return this._sContentDensityClass;
    }

  });
});