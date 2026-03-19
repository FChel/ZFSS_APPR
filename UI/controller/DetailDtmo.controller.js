sap.ui.define([
  "./BaseController",
  "sap/ui/model/json/JSONModel",
  "sap/ui/model/resource/ResourceModel",
  "sap/m/FormattedText",
  "sap/m/MessageBox"
  ], function (BaseController, JSONModel, ResourceModel, FormattedText, MessageBox) {
  "use strict";

  var ACTIONS = Object.freeze({
    "APPROVE"     : "53",
    "REJECT"      : "57"
  });

  return BaseController.extend("au.gov.defence.roman.zfss.appr.controller.DetailDtmo", {

    /**
     * init
     */
    onInit: function () {

      // routing pattern matching
      this.getRouter().getRoute("object_4100").attachPatternMatched(this._onObjectMatched, this);

      // viewModel
      var oViewModel = new JSONModel({
        busy: false,
        comment: "",
        currentApprover: "",
        displayMode: true
      });
      this.setModel(oViewModel, "viewModel");

      // Default model
      this.setModel(new JSONModel({}));

      // message manager init
      this.registerMessageManager();

      // register DTMO app
      var sModelPath = $.sap.getModulePath("au.gov.defence.roman.zfss.dtmo");
      jQuery.sap.includeStyleSheet(sModelPath + "/css/style.css");

      var i18nModel = new ResourceModel({
        bundleName: "au.gov.defence.roman.zfss.dtmo.i18n.i18n"
      });
      this.util = sap.ui.requireSync("au/gov/defence/roman/zfss/dtmo/model/util");
      this.util.loadDropDowns(this.getOwnerComponent(), i18nModel);

      this.embeddedView = this.byId("CreateView");
      this.embeddedView.setModel(i18nModel, "i18n");
      this.embeddedViewController = this.embeddedView.getController();
      this.embeddedViewController.mainModel = this.getOwnerComponent().getModel("dtmo");
      this.setModel(new JSONModel({}));

      this.util.makeFormReadOnly(this.embeddedView.getContent());

    },

    /**
     * approve the request
     */
    onApprove: function () {
      var sAction = "";
      var sTitle = this.getResourceBundle().getText("dtmoConfirmApprovalTitle");
      var sText = "";
      var oData = this.getModel("apprModel").oData;
      var oDtmoData = this.embeddedView.getBindingContext().getObject();

      sAction = ACTIONS.APPROVE;
      switch (oDtmoData.PaymentType){
        case "SSAL":
          sText = this.getResourceBundle().getText("dtmoConfirmApprovalTextSsal");
          break;
        case "SOFA":
          sText = this.getResourceBundle().getText("dtmoConfirmApprovalTextSofa");
          break;
        case "PAYG":
          sText = this.getResourceBundle().getText("dtmoConfirmApprovalTextPayg");
          break;
      }

      //if (oDtmoData.PaymentType === "SSAL") {
      //  sTitle = this.getResourceBundle().getText("dtmoConfirmApprovalTitle");
      //  sText= this.getResourceBundle().getText("dtmoConfirmApprovalTextSsal");
      //} else {
      // sTitle = this.getResourceBundle().getText("dtmoConfirmApprovalTitle");
      //  sText= this.getResourceBundle().getText("dtmoConfirmApprovalTextPayg");
      //}

      this._actionConfirm(sAction, sTitle, sText);
    },

    /**
     * reject the request
     */
    onReject: function () {
      this.getRejectConfirmationDialog().open();
    },

    /**
     *
     */
    onLiveChangeRejectReason: function(oEvent) {
      var sText = oEvent.getParameter("value");
      var oParent = oEvent.getSource().getParent();
      oParent.getBeginButton().setEnabled(sText.length > 0);
    },

    /**
     *
     */
    onRejectConfirmOk: function(oEvent)  {
      this.saveData(ACTIONS.REJECT);
      this.getRejectConfirmationDialog().close();
    },

    /**
     * close item more data dialog
     */
    onRejectConfirmCancel: function() {
      this.getRejectConfirmationDialog().close();
    },

    /**
     * return the dialog (create if necessary)
     */
    getRejectConfirmationDialog: function () {
      if (! this.oRejectConfirmDialog) {
        this.oRejectConfirmDialog = sap.ui.xmlfragment("au.gov.defence.roman.zfss.appr.view.RejectConfirmation", this);
        this.oRejectConfirmDialog.setEscapeHandler(function(oEscHandler) {oEscHandler.reject(); });
        this.getView().addDependent(this.oRejectConfirmDialog);
      }
      return this.oRejectConfirmDialog;
    },

    /**
     * confirm tje approve/reject action
     */
    _actionConfirm: function(sAction, sTitle, sText) {

      var oFormattedText = new sap.m.FormattedText("FormattedText", { htmlText: sText });

      sap.m.MessageBox.warning(oFormattedText, {
        title: sTitle,
        initialFocus: null,
        actions: [sap.m.MessageBox.Action.OK, sap.m.MessageBox.Action.CANCEL],
        onClose: function(sActions) {
          if (sActions === sap.m.MessageBox.Action.OK) {
            this.saveData(sAction);
          }
        }.bind(this)
      });

    },

    /**
     * perform the specified sAction (approve, forward or reject)
     */
    saveData: function (sAction) {

      var oViewModel = this.getModel("viewModel");
      oViewModel.setProperty("/busy", true);

      var oData = this.getModel("apprModel").oData;
      oData.Action = sAction;
      if (sAction === ACTIONS.REJECT) {
        oData.Reason = oViewModel.getProperty("/comment");
      }

      var sTitle = "";
      var sText = "";

      // odata create (post)
      var oModel = this.getOwnerComponent().getModel();

      oModel.create("/Approvals", oData, {
        success: function (oResult, oResponse) {
          oViewModel.setProperty("/busy", false);

          // bind
          this.getModel().setData(oResult);
          this.getView().bindElement({path: "/"});

          switch (sAction) {
          case ACTIONS.APPROVE:
            var aMessage = this.getModel("message").oData;
            if (aMessage.length > 0) {
              sTitle = this.getResourceBundle().getText("dtmoApprovalErrorTitle");
              sText += this.getResourceBundle().getText("dtmoApprovalErrorText1");
              for (var i = 0; i < aMessage.length; i++) {
                sText += "<li>" + aMessage[i].message + "</li>";
              }
              sText += this.getResourceBundle().getText("dtmoApprovalErrorText2");
              var oFormattedText = new FormattedText("", { htmlText: sText });
              sap.m.MessageBox.error(oFormattedText, {
                title: sTitle,
                initialFocus: null,
                onClose: function(sAction) {
                }.bind(this)
              });
            } else {
              sTitle = this.getResourceBundle().getText("dtmoApprovedTitle");
              sText = this.getResourceBundle().getText("dtmoApprovedText", [oResult.ApprovalKey]);
              sap.m.MessageBox.success(sText, {
                title: sTitle,
                initialFocus: null,
                onClose: function(sAction) {
                  this.onCloseDetailPress();
                }.bind(this)
              });
            }
            break;
          case ACTIONS.REJECT:
            sTitle = this.getResourceBundle().getText("dtmoRejectedTitle");
            sText = this.getResourceBundle().getText("dtmoRejectedText", [oResult.ApprovalKey]);
            sap.m.MessageBox.warning(sText,{
              title: sTitle,
              initialFocus: null,
              onClose: function(sAction) {
                this.onCloseDetailPress();
              }.bind(this)
            });
            break;
          default:
            break;
          }

        }.bind(this),
        error: function (oError) {
          oViewModel.setProperty("/busy", false);
        }
      });

    },

    /* =========================================================== */
    /* pattern match handler methods                               */
    /* =========================================================== */

    /**
     * Binds the view to the object path
     * @function
     * @param {sap.ui.base.Event} oEvent pattern match event in route 'object'
     * @private
     */
    _onObjectMatched: function (oEvent) {
      this.getModel("appView").setProperty("/layout", "TwoColumnsMidExpanded");
      this.getModel("appView").setProperty("/actionButtonsInfo/midColumn/fullScreen", false);

      var sApprType = oEvent.getParameter("arguments").apprType;
      var sApprId = oEvent.getParameter("arguments").apprId;
      this.embeddedViewController.mainModel.metadataLoaded().then( function() {
        this._bindView(sApprType, sApprId);
      }.bind(this));
    },

    /* =========================================================== */
    /* data binding methods                                       */
    /* =========================================================== */

    /**
     *
     */
    _bindView: function (sApprType, sApprId) {
      var oViewModel = this.getModel("viewModel");
      oViewModel.setProperty("/busy", true);

      oViewModel.setProperty("/comment", "");
      oViewModel.setProperty("/currentApprover", "");

      var oModel = this.getOwnerComponent().getModel();
      var sPath = oModel.createKey("/Approvals", {
        ApprovalType : sApprType,
        ApprovalId :  sApprId
      });

      oModel.read(sPath, {
        success: function(oData) {
          // bind appr
          this.setModel(new JSONModel(oData), "apprModel");

          var aDtmoKey = oData.ApprovalKey.split("-");
          this.embeddedViewController._bindView(aDtmoKey[1], aDtmoKey[0], aDtmoKey[2]).then(function(oData1) {
            if (oData1) {
              this.util.makeFormReadOnly(this.embeddedView.getContent());
              oViewModel.setProperty("/busy", false);
            }
          }.bind(this));

        }.bind(this),
        error: function (oError) {
          oViewModel.setProperty("/busy", false);
        }
      });


      // No data for the binding
      if (sPath !== "") {
        this.getOwnerComponent().oListSelector.selectAListItem(sPath);
      } else {
        this.getRouter().getTargets().display("detailObjectNotFound");
        this.getOwnerComponent().oListSelector.clearMasterListSelection();
      }
    },


    /**
     * Set the full screen mode to false and navigate to master page
     */
    onCloseDetailPress: function () {
      // No item should be selected on master after detail page is closed
      this.getOwnerComponent().oListSelector.clearMasterListSelection();
      this.getRouter().navTo("master");
    },

    /**
     * Toggle between full and non full screen mode.
     */
    toggleFullScreen: function () {
      var bFullScreen = this.getModel("appView").getProperty("/actionButtonsInfo/midColumn/fullScreen");
      if (bFullScreen === true) {
        this.getModel("appView").setProperty("/layout", "TwoColumnsMidExpanded");
      } else {
        this.getModel("appView").setProperty("/layout", "MidColumnFullScreen");
      }
      this.getModel("appView").setProperty("/actionButtonsInfo/midColumn/fullScreen", !bFullScreen);
    }

  });
});