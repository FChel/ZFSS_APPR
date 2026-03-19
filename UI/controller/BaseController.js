sap.ui.define([
  "sap/ui/core/mvc/Controller",
  "sap/ui/core/routing/History",
  "sap/ui/model/json/JSONModel",
  "sap/ui/model/Filter",
  "sap/ui/model/FilterOperator",
  "sap/m/MessageBox",
  "fss/ssp/model/util",
  "sap/ui/model/resource/ResourceModel"
], function (Controller, History, JSONModel, Filter, FilterOperator, MessageBox, util, ResourceModel) {
  "use strict";

  return Controller.extend("au.gov.defence.roman.zfss.appr.controller.BaseController", {
    onFilePress: function(oEvent){
      var deviceData = this.getModel("device").getData();

      var oSrc = oEvent.getSource();
      var sPath = oSrc.getBindingContext().getObject().__metadata.uri + "/$value";
      var oViewModel = this.getModel("viewModel");

      if(deviceData.browser.name === "sf"){
        sap.m.URLHelper.redirect(sPath, true);
      }
      else{
        var sFileName = oSrc.getFileName();
        var oFileNameAndExtension = oSrc._splitFileName(sFileName, false);
        var data = null;
        var oXhr = new window.XMLHttpRequest();
        // oXhr.open("GET", oSrc.getUrl());
        oXhr.open("GET", sPath);
        // For "csv" type response type should be "string" as sap.ui.core.util.File.save API expects data to be in string.
        // To .csv files prepend utf-8 byte-order-mark will be added to string so blob type will fail.
        if (oFileNameAndExtension.extension !== "csv") {
          oXhr.responseType = "blob";// force the HTTP response, response-type header to be blob. Note:- by default it will be string.
        }
        oXhr.onreadystatechange = function(xhrEvent){
          var iStatus = xhrEvent.target.status;
          var iState = xhrEvent.target.readyState;

          if(iState === 4){
            oViewModel.setProperty("/busy", false);
          }
        };
        oXhr.onload = function() {
          var sFileExtension = oFileNameAndExtension.extension;
          sFileName = oFileNameAndExtension.name;
          data = oXhr.response; // oXhr.response is now a blob object
          sap.ui.core.util.File.save(data, sFileName, sFileExtension, this.getMimeType(), "utf-8");
        }.bind(oSrc);
        oViewModel.setProperty("/busy", true);
        oXhr.send();
      }
    },

    /**
     * Convenience method for accessing the router in every controller of the application.
     * @public
     * @returns {sap.ui.core.routing.Router} the router for this component
     */
    getRouter : function () {
      return this.getOwnerComponent().getRouter();
    },

    /**
     * Event handler when user clicks on User button. It displays the user details.
     * @param {sap.ui.base.Event} oEvent the button press event
     * @public
     */
    onUserPress: function(oEvent){
      var oButton = oEvent.getSource();

      // create popover
      if (!this.oUserPopover) {
        this.oUserPopover = sap.ui.xmlfragment("au.gov.defence.roman.zfss.appr.view.UserPopover", this);
        this.getView().addDependent(this.oUserPopover);
      }
      if (this.oUserPopover.isOpen() ) {
        this.oUserPopover.close();
      } else {
        this.oUserPopover.openBy(oButton);
      }
    },

    /**
     * Convenience method for getting the view model by name in every controller of the application.
     * @public
     * @param {string} sName the model name
     * @returns {sap.ui.model.Model} the model instance
     */
    getModel : function (sName) {
      return this.getView().getModel(sName);
    },

    /**
     * Convenience method for setting the view model in every controller of the application.
     * @public
     * @param {sap.ui.model.Model} oModel the model instance
     * @param {string} sName the model name
     * @returns {sap.ui.mvc.View} the view instance
     */
    setModel : function (oModel, sName) {
      return this.getView().setModel(oModel, sName);
    },

    /**
     * Convenience method for getting the resource bundle.
     * @public
     * @returns {sap.ui.model.resource.ResourceModel} the resourceModel of the component
     */
    getResourceBundle : function () {
      return this.getOwnerComponent().getModel("i18n").getResourceBundle();
    },

    /**
     * Event handler when Value help button gets pressed. It manages the creation and display of the value 
     * help dialog using vhConfigModel JSON model. It creates the Filterbar and result's table
     * @param {sap.ui.base.Event} oEvent the button press event
     * @public
     */
    onValueHelpRequest: function(oEvent) {
      this.embeddedView.getController().onValueHelpRequest(oEvent);
    },

    /**
     * Event handler when Search button within value help dialog gets pressed. It uses the values user has entered to 
     * filter and update the result's table
     * @param {sap.ui.base.Event} oEvent the button press event
     * @public
     */
    onValueHelpSearch: function(oEvent) {
      this.embeddedView.getController().onValueHelpSearch(oEvent);
    },

    /**
     * Event handler when Cancel button within value help dialog gets pressed. It closes the value help dialog
     * @param {sap.ui.base.Event} oEvent the button press event
     * @public
     */
    onValueHelpCancel: function(oEvent) {
      this.embeddedView.getController().onValueHelpCancel(oEvent);
      // oEvent.getSource().close();
    },

    /**
     * Event handler when an Item within the result's table is selected. It uses vhConfigModel JSON model 
     * to bind the values to the view's model.
     * @param {sap.ui.base.Event} oEvent the item selection event
     * @public
     */
    onValueHelpSelect: function(oEvent) {
      this.embeddedView.getController().onValueHelpSelect(oEvent);
    },

    /**
     * Event handler when a value is changed in input field. It uses vhConfigModel JSON model 
     * to read the data from oData and bind the correct values. If key is invalid, an error is displayed. 
     * @param {sap.ui.base.Event} oEvent the input change event
     * @public
     */
    onSearchHelpValueChange: function(oEvent) {
      this.embeddedView.getController().onSearchHelpValueChange(oEvent);
    },

    /**
     *This method binds a value to a field on screen.
     * @param {string} sBoundField field to be bound.
     * @param {var} fieldValue value to be bound to the field
     * @param {sap.m.Dialog} oDialog the dialog where the field exists. If null, the field is assumed to be on view.
     * @public
     */
    _setBoundValue: function(sBoundField, fieldValue, oDialog) {
      var parentControl = oDialog ? oDialog : this.getView();

      var oBinding = this.getModelAndPath(sBoundField);
      var sModel = oBinding.sModel;

      var sPath = oBinding.sPath; //(sBoundField.indexOf(">") >= 0) ? sBoundField.split(">")[1] : sBoundField;

      if (!sPath.startsWith("/")) {
        if (!parentControl.getBindingContext()) {
          return;
        }
        sPath = parentControl.getBindingContext().getPath() + (parentControl.getBindingContext().getPath() === "/" ? "" : "/") + oBinding.sPath;
      }

      if (parentControl.getModel(sModel)) {
        //we need this dummy setting so that UI updates if the binding value is the same as before.
        parentControl.getModel(sModel).setProperty(sPath, "");

        parentControl.getModel(sModel).setProperty(sPath, fieldValue);

        //we need to update list of SONs whenever the vendor changes
        if (sBoundField === "VendorNumber" && this.determineSON) {
          this.determineSON();
        }
      }
    },

    /**
     *This method resolved filed binding name to its model and path.
     * @param {string} sBoundField field to be resolved.
     * @return {Object} returns an object with sPath and sModel of the resolved values
     * @public
     */
    getModelAndPath: function(sBoundField) {
      return {
        sModel: (sBoundField.indexOf(">") >= 0) ? sBoundField.split(">")[0] : undefined,
        sPath: (sBoundField.indexOf(">") >= 0) ? sBoundField.split(">")[1] : sBoundField
      };
    },

    /**
     * Event handler for navigating back.
     * It there is a history entry we go one step back in the browser history
     * If not, it will replace the current entry of the browser history with the master route.
     * @public
     */
    onNavBack : function() {
      var sPreviousHash = History.getInstance().getPreviousHash();

      if (sPreviousHash !== undefined) {
        // eslint-disable-next-line sap-no-history-manipulation
        history.go(-1);
      } else {
        this.getRouter().navTo("master", {}, true);
      }
    },

    /**
     * Extends byId function. It tries to find the control in associated view or it's main child CreateView.
     * @param {String} sId control's ID
     * @returns {Control} found control or null if not found
     */
    getById: function(sId){
      var ctrl = this.byId(sId);
      if(!ctrl){
        ctrl = this.byId("CreateView").byId(sId);
      }
      return ctrl;
    },

    /**
     * This method reads the list of attachments for a document using its path and retruns the 
     * data as part of resolving the promise. The promise will resolve to null if there is an error
     * @param {string} sPath the path to attachments entity
     * @param {Promise} promise the promise to be resolved
     * @public
     */
    readSspAttachments: function(sPath, promise) {
      var oViewModel = this.getModel("viewModel");
      var i18nModel = new ResourceModel({
         bundleName: "fss.ssp.i18n.i18n"
      });
      var resourceBundle = i18nModel.getResourceBundle();
      oViewModel.setProperty("/busy", true);
      var mParameters = {
        method: "GET",
        success: function(oData) {
          oViewModel.setProperty("/busy", false);
          util.removeMetadata(oData.results);
          if (promise) {
            promise.resolve(oData.results);
          }
        },
        error: function(oError) {
          oViewModel.setProperty("/busy", false);
          if (promise) {
            promise.resolve([]);
          }

          var aErrors = util.processODataError(oError, resourceBundle);
          this.getModel("ErrorModel").setProperty("/errors", aErrors);
          var errorBtn = this.getById("errorBtn");
          this.showErrorPopover(errorBtn);

        }.bind(this)
      };
      this.sspModel.read(sPath, mParameters);
    },
    
  /* =========================================================== */
  /* messaging methods                                           */
  /* =========================================================== */

  /**
   * 
   */
  registerMessageManager: function() {
    // set message model
    var oMessageManager = sap.ui.getCore().getMessageManager();
    this.setModel(oMessageManager.getMessageModel(), "message");
    oMessageManager.registerObject(this.getView(), true);
  }    

  });

});