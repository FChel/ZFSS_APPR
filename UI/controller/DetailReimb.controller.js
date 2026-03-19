sap.ui.define([
  "./BaseController",
  "./FSSValueHelp",
  "../model/formatter",
  "sap/ui/model/json/JSONModel",
  "sap/ui/core/syncStyleClass"
], function (BaseController, valueHelp, formatter, JSONModel, syncStyleClass) {
  "use strict";

  var ACTIONS = Object.freeze({
    "APPROVE"       : "53",
    "FORWARD"     : "55",
    "RETURN"      : "56",
    "REJECT"      : "57",
    "REFRESH"     : "61"
  });

  var CONST = Object.freeze({
    "TRAVEL"      : "RE23",
    "STUDYBANK"     : "RE24",
    "DASS"          : "RE25"
  });

  return BaseController.extend("au.gov.defence.roman.zfss.appr.controller.DetailReimb", {

    formatter: formatter,

    /**
     *
     */
    onInit: function () {
      // get routing parameter
      this.getRouter().getRoute("object_1000").attachPatternMatched(this._onObjectMatched, this);
      this.getRouter().getRoute("object_1100").attachPatternMatched(this._onObjectMatched, this);

      // viewModel
      var oViewModel = new JSONModel({
        busy: false,
        delay: 0,
        infoText: this.getResourceBundle().getText("infoText"),
        comment: "",
        lineCount: 0,
        lineTotal: 0,
        currentApprover: ""
      });
      this.setModel(oViewModel, "viewModel");

      // metadata loaded
      this.getOwnerComponent().getModel().metadataLoaded().then(this._onMetadataLoaded.bind(this));

      // FSS model
      this.fssModel = this.getOwnerComponent().getModel("fss");
      this.setModel(new JSONModel({}));

      // load payment types & sub-types (groups)
      var that = this;
      var filter = [];
      var payCatFilter = new sap.ui.model.Filter('PaymentCategory', sap.ui.model.FilterOperator.EQ, 'REIMB');
      filter.push(payCatFilter);

      this.fssModel.read("/PaymtTypes", {
        filters: filter,
        success: function (oData, oResponse) {
          var oPayTypeModel = new JSONModel();
          oPayTypeModel.setData(oData.results);
          that.setModel(oPayTypeModel, "payTypeModel");

          that.fssModel.read("/PaymtGroups", {
            success: function (oData, oResponse) {
              var oPayGroupModel = new JSONModel();
              oPayGroupModel.setData(oData.results);
              that.setModel(oPayGroupModel, "payGroupModel");
            }
          });
        }
      });
    },

    /**
     * show vendor payment history
     */
    onShowPaymentHistory: function (oEvent) {
      var oButton = oEvent.getSource();
      var sPath = this.getModel("viewModel").getProperty("/objectPath");
      var oObject = this.fssModel.getObject(sPath);

      var aFilter = [];
      aFilter.push(new sap.ui.model.Filter('Vendor', sap.ui.model.FilterOperator.EQ, oObject.Vendor));

      var that = this;
      this.fssModel.read("/VendorDocs" , {
        filters: aFilter,
        success: function (oData, oResponse) {
          var oVenDocModel = new JSONModel();
          oVenDocModel.setData(oData.results);
          that.setModel(oVenDocModel, "venDocModel");
        }
      });

      this.getVendorDocPopup().openBy(oButton);
    },

    /*
    *
    */
    onShowPayHistoryMulti: function(oEvent) {
      var oButton = oEvent.getSource();
      var oBindingContext = oButton.getBindingContext();
      var sPath;

      sPath = oBindingContext.getPath();
      var iIndex = parseInt( /[^/]*$/.exec(sPath)[0] );

      sPath = this.getModel("viewModel").getProperty("/objectPath");
      var aItemPaths = this.fssModel.getObject(sPath + '/Items');

      sPath = "/" + aItemPaths[iIndex];
      var oData = this.fssModel.getObject(sPath);

      var aFilter = [];
      aFilter.push(new sap.ui.model.Filter('RequestID', sap.ui.model.FilterOperator.EQ, oData.RequestID));
      aFilter.push(new sap.ui.model.Filter('EmpPernr', sap.ui.model.FilterOperator.EQ, oData.EmpPernr));

      var that = this;
      this.fssModel.read("/VendorDocs" , {
        filters: aFilter,
        success: function (oData, oResponse) {
          var oVenDocModel = new JSONModel();
          oVenDocModel.setData(oData.results);
          that.setModel(oVenDocModel, "venDocModel");
        }
      });

      this.getVendorDocPopup().openBy(oButton);
    },

    /**
     * returns the vendor payment history popup (creates if necessary)
     */
    getVendorDocPopup: function () {
      if (! this.oVendorDoc) {
        this.oVendorDoc = sap.ui.xmlfragment("au.gov.defence.roman.zfss.myfi.view.DetailVendorDoc", this);
        jQuery.sap.syncStyleClass("sapUiSizeCompact", this.getView(), this.oVendorDoc);
        this.getView().addDependent(this.oVendorDoc);
      }
      return this.oVendorDoc;
    },

    /*
    *
    */
    onBeforeOpenPopover: function () {
      this.setModel(new JSONModel(), "venDocModel");
    },

    /*
    *
    */
    onClosePopover: function () {
      this.getVendorDocPopup().close();
    },

    /**
     * approve
     */
    onApprove: function() {
      var sPath = this.getModel("viewModel").getProperty("/objectPath");
      var oData = this.fssModel.getObject(sPath);
      var fAmount = parseFloat(oData.TotalVal);
      var sAmount = '$' + fAmount.toFixed(2).replace(/\d(?=(\d{3})+\.)/g, '$&,');
      var sTitle = this.getResourceBundle().getText("reimbConfirmApprovalTitle");
      var sText = this.getResourceBundle().getText("reimbConfirmApprovalText", [sAmount]);
      var oController = this;

      sap.m.MessageBox.warning(sText,{
        title: sTitle,
        initialFocus: null,
        actions: [sap.m.MessageBox.Action.YES, sap.m.MessageBox.Action.CANCEL],
        onClose: function(sActions) {
          if (sActions === sap.m.MessageBox.Action.YES) {
            oController.saveRequest(ACTIONS.APPROVE);
          }
        }
      });
    },

    /**
     * reject or return
     */
    onReject: function (bReject) {
      var oController = this;

      // clear comment field
      oController.getModel("viewModel").setProperty("/comment", "");

      // create the dialog
      var sAction;
      var sTitle;
      var sText;
      var sPlaceHolder;
      var sButtonText;

      if (bReject) {
        sAction = ACTIONS.REJECT;
        sTitle = oController.getResourceBundle().getText("rejectConfirmTitle");
        sText = oController.getResourceBundle().getText("rejectConfirmText");
        sPlaceHolder = oController.getResourceBundle().getText("rejectConfirmReasonLabel");
        sButtonText = oController.getResourceBundle().getText("rejectConfirmButton");
      } else {
        sAction = ACTIONS.RETURN;
        sTitle = oController.getResourceBundle().getText("returnConfirmTitle");
        sText = oController.getResourceBundle().getText("returnConfirmText");
        sPlaceHolder = oController.getResourceBundle().getText("returnConfirmReasonLabel");
        sButtonText = oController.getResourceBundle().getText("returnConfirmButton");
      }

      oController.oActionDialog = new sap.m.Dialog({
        title: sTitle,
        state: 'Warning',
        type: 'Message',
        resizable: true,
        draggable: true,
        stretch: '{= !!${device>/system/phone}}',
        content: [
          new sap.m.Label({ text: sText, labelFor: 'reasonText'}),
          new sap.m.TextArea('reasonText', {
            liveChange: function(oEvent) {
              var sText = oEvent.getParameter('value');
              var parent = oEvent.getSource().getParent();

              parent.getBeginButton().setEnabled(sText.length > 0);
            },
            width: '100%',
            value: '{viewModel>/comment}',
            placeholder: sPlaceHolder
          })
        ],
        beginButton: new sap.m.Button({
          text: sButtonText,
          enabled: false,
          press: function () {
            oController.saveRequest(sAction);
          }
        }),
        endButton: new sap.m.Button({
          text: oController.getResourceBundle().getText("returnCancelButton"),
          press: function () {
            oController.oActionDialog.close();
          }
        }),
        afterClose: function() {
          oController.oActionDialog.destroy();
        }
      });

      oController.getView().addDependent(oController.oActionDialog);
      oController.oActionDialog.open();
    },

    /**
     * forward
     */
    onOpenForwardDialog: function() {
      this.getSubmitDialog().open();
    },

    /**
     * forward for approval
     */
    onReimburseConfirmForward: function() {
      var oInput = sap.ui.getCore().byId("_IDEGen_input040");
      var sAppr = "";
      if (oInput) {
        sAppr = oInput.getValue();
      }
      if (sAppr.length < 7 || sAppr.length > 8 || !this.isPosInt(sAppr) || sAppr === this.getModel("viewModel").getProperty("/currentApprover")) {
        sap.m.MessageBox.error(this.getResourceBundle().getText("reimbForwardInvalidApprover"), {
          title: this.getResourceBundle().getText("reimbForwardError"),
          initialFocus: null,
          onClose: function(sAction) {
          }
        });
      } else {
        this.saveRequest(ACTIONS.FORWARD);
      }
    },

    /*
    *
    */
    isPosInt: function (str) {
      str = str.trim();
      if (! str) {
        return false;
      }
      str = str.replace(/^0+/, "") || "0";
      var n = Math.floor(Number(str));
      return n !== Infinity && String(n) === str && n >= 0;
    },

    /**
     * close submit confirm dialog
     */
    onReimburseCloseSubmitDialog: function() {
      this.getSubmitDialog().close();
    },

    /**
     * Returns the submit/forward confirmation dialog (creates if necessary)
     */
    getSubmitDialog: function (bApprove) {
      if (! this.oSubmitDialog) {
        this.oSubmitDialog = sap.ui.xmlfragment("au.gov.defence.roman.zfss.myfi.view.ReimburseSubmit", this);
        this.oSubmitDialog.setEscapeHandler(function(oEscHandler) {oEscHandler.reject(); });
        this.getView().addDependent(this.oSubmitDialog);
        syncStyleClass("sapUiSizeCompact", this.getView(), this.oSubmitDialog);
      }
      return this.oSubmitDialog;
    },

    /**
     * approver value help
     */
    onValueHelpApprover: function(oEvent){
      valueHelp.open(
        this.getView(),
        this.fssModel,
        oEvent,
        "Employees",
        "EmployeeID",
        "Supervisor EID",
        "EmployeeName",
        "Name",
        "EmailAddress",
        "Email Address",
        "Approver Search",
        "Search by Employee ID or Name");
    },

    /**
     * save request
     */
    saveRequest: function (sAction) {

      var oViewModel = this.getModel("viewModel");
      oViewModel.setProperty("/busy", true);

      // get data
      var sPath = oViewModel.getProperty("/objectPath");
      var oData = this.fssModel.getObject(sPath, {
        expand: "Items"
      });

      // delete Attachments always
      //delete oData.Attachments;

      // manually update action, comment & new approver (for forwarding)
      oData.Action = sAction;
      oData.ApproverComment = oViewModel.getProperty("/comment");
      if (sAction === ACTIONS.FORWARD) {
        var oInput = sap.ui.getCore().byId("_IDEGen_input040");
        if (oInput) {
          oData.ApproverPernr = oInput.getValue();
        }
      }

      // odata create (post)
      var oController = this;
      oController.fssModel.create(oViewModel.getProperty("/entity"), oData, {
        success: function (oDataSaved, oResponse) {
          oViewModel.setProperty("/busy", false);

          var sTitle = "";
          var sText = "";

                  oController.getModel().setData(oDataSaved);
                  oController.getView().bindElement({path: "/"});

          switch (sAction) {
            case ACTIONS.APPROVE:
              if (oDataSaved.ErrCode === 0) {
                sTitle = oController.getResourceBundle().getText("reimbApprovedTitle");
                sText = oController.getResourceBundle().getText("reimbApprovedText");
                sap.m.MessageBox.success(sText,{
                  title: sTitle,
                  initialFocus: null,
                  onClose: function(sAction) {
                    oController.onCloseDetailPress();
                  }
                });
              } else {
                sText = oDataSaved.ErrText + "\n";
                var aOdtItm = oDataSaved.Items.results;
                for (var i = 0; i < aOdtItm.length; i++) {
                  if (aOdtItm[i].Status === "Error") {
                    sText += "Line " + aOdtItm[i].ItemID + ": " +  aOdtItm[i].StatusText + "\n";
                  }
                }

                sap.m.MessageBox.error(sText, {
                  title: oController.getResourceBundle().getText("reimbErrorTopText"),
                  initialFocus: null,
                  onClose: function(sAction) {
                  }
                });
              }
              break;

            case ACTIONS.FORWARD:
              if (oDataSaved.ErrCode === 0) {
                sTitle = oController.getResourceBundle().getText("reimbForwardedTitle");
                sText = oController.getResourceBundle().getText("reimbForwardedText");
                sap.m.MessageBox.success(sText,{
                  title: sTitle,
                  initialFocus: null,
                  onClose: function(sAction) {
                    oController.getSubmitDialog().close();
                    oController.onCloseDetailPress();
                  }
                });
              } else {
                sText = oDataSaved.ErrText + "\n";
                var aOdtItm = oDataSaved.Items.results;
                if (aOdtItm) {
                  for (var i = 0; i < aOdtItm.length; i++) {
                    if (aOdtItm[i].Status === "Error") {
                      sText += "Line " + aOdtItm[i].ItemID + ": " +  aOdtItm[i].StatusText + "\n";
                    }
                  }
                }

                sap.m.MessageBox.error(sText, {
                  title: oController.getResourceBundle().getText("reimbErrorTopText"),
                  initialFocus: null,
                  onClose: function(sAction) {
                  }
                });
              }
              break;

            case ACTIONS.RETURN:
              oController.oActionDialog.close();
              sTitle = oController.getResourceBundle().getText("reimbReturnedTitle");
              sText = oController.getResourceBundle().getText("reimbReturnedText");
              sap.m.MessageBox.success(sText,{
                title: sTitle,
                initialFocus: null,
                onClose: function(sAction) {
                  oController.onCloseDetailPress();
                }
              });
              break;

            case ACTIONS.REJECT:
              oController.oActionDialog.close();
              sTitle = oController.getResourceBundle().getText("reimbRejectedTitle");
              sText = oController.getResourceBundle().getText("reimbRejectedText");
              sap.m.MessageBox.success(sText,{
                title: sTitle,
                initialFocus: null,
                onClose: function(sAction) {
                  oController.onCloseDetailPress();
                }
              });
              break;

            default:
              sText = oController.getResourceBundle().getText("genericSaveText");
              sap.m.MessageToast.show(sText);
              break;
          }


        },
        error: function(oError) {
          oViewModel.setProperty("/busy", false);
        }
      });

    },

    /**
     * Binds the view to the object path
     * @function
     * @param {sap.ui.base.Event} oEvent pattern match event in route 'object'
     * @private
     */
    _onObjectMatched: function (oEvent) {
      this.getModel("appView").setProperty("/layout", "TwoColumnsMidExpanded");

      var sObjectId = oEvent.getParameter("arguments").apprId;
      this.fssModel.metadataLoaded().then( function() {
        this._bindView(sObjectId);
      }.bind(this));

    },

    /**
     * Binds the view to the selected object. Makes sure that detail view displays
     * a busy indicator while data for the corresponding element binding is loaded.
     * @function
     * @param {string} sObjectId Id of the object to be bound to the view.
     * @private
     */
    _bindView: function (sObjectId) {
      var oViewModel = this.getModel("viewModel");
      oViewModel.setProperty("/busy", true);

      // get routing parameter
      var oHashChanger = new sap.ui.core.routing.HashChanger();
      var sHash = oHashChanger.getHash().toUpperCase();

      // multi or single
      var sEntity;
      var sExpand;
      var sApprovalType;
      var bMultiClaim;
      if (sHash.includes("MULTI/")) {
        sEntity = "/MCRequests";
        sExpand = "Items,Attachments,Vendors";
        sApprovalType = "1100";
        bMultiClaim = true;
      } else {
        sEntity = "/Requests";
        sExpand = "Items,Attachments";
        sApprovalType = "1000";
        bMultiClaim = false;
      }
      oViewModel.setProperty("/entity", sEntity);
      oViewModel.setProperty("/multiClaim", bMultiClaim);

           	// object path of reimbursement object
      var iRequestId = sObjectId.replace(/\s/g, '');
      var sObjectPath = this.fssModel.createKey(sEntity, {
        RequestID: iRequestId
      });
      oViewModel.setProperty("/objectPath", sObjectPath);

      // read reimbursement object and bind
      var oController = this;
      this.fssModel.read(sObjectPath, {
        urlParameters: {"$expand": sExpand },
              method: "GET",
              async: false,
              success: function(oData) {
                oViewModel.setProperty("/busy", false);

                // default curr if not specified
                if (oData.Currency === "") {
                  oData.Currency = "AUD";
                }

                // set ReqOpen flag to false (should be false anyway but just in case)
                oData.ReqOpen = false;

                // view model values
                  oViewModel.setProperty("/isTravel" , oData.PaymentType === CONST.TRAVEL);
            oViewModel.setProperty("/isStudy", ( (oData.PaymentType === CONST.STUDYBANK)
                || (oData.PaymentType === CONST.DASS ) ) );

                  oViewModel.setProperty("/currentApprover", oData.ApproverPernr);
                  oViewModel.setProperty("/lineCount", oData.Items.results.length);
                if (bMultiClaim) {
                var fTotal = 0;
                for (var i = 0; i < oData.Items.results.length; i++) {
                  fTotal += oController.roundToTwo(parseFloat(oData.Items.results[i].Amount));
                }
                fTotal = oController.roundToTwo(fTotal);
                oViewModel.setProperty("/lineTotal", fTotal);
                } else {
                  oViewModel.setProperty("/lineTotal", oData.LineTotal);
                }

                // bind
          oController.getModel().setData(oData);
          oController.getView().bindElement({path: "/"});

          if(oData.ErrCode === 24){
            sap.m.MessageBox.error(oData.ErrText);
                  }

          // set the list binding (approval path)
          var oModel = oController.getOwnerComponent().getModel();
                var sApprovalPath = oModel.createKey("/Approvals", {
            ApprovalType: sApprovalType,
            ApprovalId: sObjectId
          });

          // No data for the binding
          if (sApprovalPath !== "") {
            oController.getOwnerComponent().oListSelector.selectAListItem(sApprovalPath);
          } else {
            oController.getRouter().getTargets().display("detailObjectNotFound");
            oController.getOwnerComponent().oListSelector.clearMasterListSelection();
          }
              },
        error: function (oError) {
          oViewModel.setProperty("/busy", false);
        }
      });
    },

    /*
    *
    */
    roundToTwo: function(num) {
      return +(Math.round(num + "e+2") + "e-2");
    },

    /**
     * Set the busy flag  while loading
     */
    _onMetadataLoaded : function () {
      var oViewModel = this.getModel("viewModel");
      oViewModel.setProperty("/busy", true);
    },

    /**
     * Set the full screen mode to false and navigate to master page
     */
    onCloseDetailPress: function () {
      this.getModel("appView").setProperty("/actionButtonsInfo/midColumn/fullScreen", false);
      // No item should be selected on master after detail page is closed
      this.getOwnerComponent().oListSelector.clearMasterListSelection();
      this.getRouter().navTo("master");
    },

    /**
     * Toggle between full and non full screen mode.
     */
    toggleFullScreen: function () {
      var bFullScreen = this.getModel("appView").getProperty("/actionButtonsInfo/midColumn/fullScreen");
      this.getModel("appView").setProperty("/actionButtonsInfo/midColumn/fullScreen", !bFullScreen);
      if (!bFullScreen) {
        // store current layout and go full screen
        this.getModel("appView").setProperty("/previousLayout", this.getModel("appView").getProperty("/layout"));
        this.getModel("appView").setProperty("/layout", "MidColumnFullScreen");
      } else {
        // reset to previous layout
        this.getModel("appView").setProperty("/layout",  this.getModel("appView").getProperty("/previousLayout"));
      }
    }
  });

});