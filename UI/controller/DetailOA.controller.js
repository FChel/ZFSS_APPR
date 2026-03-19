sap.ui.define([
	"./BaseController",
	"sap/ui/model/json/JSONModel",
	"../model/formatter",
	"sap/ui/core/syncStyleClass",
	"fss/ssp/model/formatter",
	"fss/ssp/model/util",
	"sap/ui/model/resource/ResourceModel"
	], function (BaseController, JSONModel, formatter, syncStyleClass, sspFormatter, util, ResourceModel) {
	"use strict";

	var ACTIONS = Object.freeze({
		"APPROVE"       : "53",
		"FORWARD"     : "55",
		"REJECT"      : "57",
		"REFRESH"     : "61"
	});

	return BaseController.extend("au.gov.defence.roman.zfss.appr.controller.DetailOA", {

		formatter: formatter,
		sspFormatter: sspFormatter,

		/* =========================================================== */
		/* lifecycle methods                                           */
		/* =========================================================== */

		onInit : function () {
			// detailOAModel for view state
			var oViewModel = new JSONModel({
				busy: false,
				delay: 0
			});
			this.setModel(oViewModel, "detailOAModel");

			// viewModel for SSP app Contract Details
			var oViewModel = new JSONModel();
			this.setModel(oViewModel, "viewModel");

			// SSP app resource bundle for SSP Contract Details View
			var i18nModel = new ResourceModel({
				bundleName: "fss.ssp.i18n.i18n"
			});
			this.embeddedView = this.byId("CreateView");
			this.embeddedView.setModel(i18nModel, "i18n");

			// SSP app model
			this.sspModel = this.getOwnerComponent().getModel("ssp");
			this.setModel(new JSONModel({}));

			// Make SSP view read only
			util.makeFormReadOnly(this.embeddedView.getContent());

			// SSP vh model init
			var vhModel = this.getOwnerComponent().getModel("vhConfigModel");
			if (vhModel && vhModel.getData()) {
				var vhConfigData = vhModel.getData();
				for(var oConfig in vhConfigData){
					if(vhConfigData[oConfig].parent){
						vhConfigData[oConfig] = $.extend( true, {}, vhConfigData[vhConfigData[oConfig].parent], vhConfigData[oConfig] );
					}
				}
			} else {
				vhModel.attachRequestCompleted(util.initialiseVHConfig.bind(this));
			}

			this.setDefaultValues();

			var uploadCollection = this.getById("uploadCollection");
			if(uploadCollection){
				uploadCollection.unbindProperty("uploadEnabled");
				uploadCollection.setUploadEnabled(true);
			}
		},

		/**
		 * 
		 */
		setDefaultValues: function(){
			this.mainDocEntitySet = "Contracts";
			this.mainKey = "ContractNumber";
			this.keyId = "2000";
			this.embeddedBindingMethod = "_bindView";

			// bind this view to the matched object
			this.getRouter().getRoute("object_2000").attachPatternMatched(this._onObjectMatched, this);
		},

		getDocType: function(isContractOnly){
			return (isContractOnly) ? "oaDoc" : "l4lDoc";
		},

		/**
		 * on oa display
		 */
		onOaDisplay: function(oEvent){
			var url = "../zfss_ssp/index.html#/Contracts/" + oEvent.getSource().getText();
			sap.m.URLHelper.redirect(url, true);
		},

		/**
		 * on prf display
		 */
		onPrfDisplay: function(oEvent){
			var prfUrl = this.getModel().getProperty("/PRFURLDisplay");
			var url = sspFormatter.escapePRFUrl(prfUrl);
			sap.m.URLHelper.redirect(url, true);
		},

		/**
		 * approve the contract
		 */
		onApprove: function(bDelegate) {

			var sTitle;
			var sText;
			if (bDelegate) {
				sTitle = this.getResourceBundle().getText("oaConfirmApprovalTitleDelegate");
				sText = this.getResourceBundle().getText("oaConfirmApprovalTextDelegate");
			} else {
				sTitle = this.getResourceBundle().getText("oaConfirmApprovalTitleDAO");
				sText = this.getResourceBundle().getText("oaConfirmApprovalTextDAO");
			}

			var oFormattedText = new sap.m.FormattedText("FormattedText", { htmlText: sText });
			var oController = this;

			sap.m.MessageBox.warning(oFormattedText, {
				title: sTitle,
				initialFocus: null,
				actions: [sap.m.MessageBox.Action.OK, sap.m.MessageBox.Action.CANCEL],
				onClose: function(sActions) {
					if (sActions === sap.m.MessageBox.Action.OK) {
						oController.saveDocument(ACTIONS.APPROVE);
					}
				}
			});
		},

		/**
		 * open forward confirmation dialog
		 */
		onOpenForwardDialog: function() {
			this.getForwardDialog().open();
		},

		/**
		 * close forward confirmation dialog
		 */
		onCloseForwardDialog: function() {
			this.getForwardDialog().close();
		},

		/**
		 * return the forward confirmation dialog (creates if necessary)
		 */
		getForwardDialog: function () {

			if (!this.oForwardDialog) {
				this.oForwardDialog = sap.ui.xmlfragment("au.gov.defence.roman.zfss.appr.view.DetailOAForward", this);
				this.oForwardDialog.setEscapeHandler(function(oEscHandler) {oEscHandler.reject(); });
				this.getView().addDependent(this.oForwardDialog);
				syncStyleClass("sapUiSizeCompact", this.getView(), this.oForwardDialog);
			}


			this.getModel().setProperty("/DelegateID", "");
			this.getModel("viewModel").setProperty("/vhDisplay/DelegateNameAppr", "");
			this.getModel("viewModel").setProperty("/vhDisplay/DelegateEIDAppr", "");
			this.getModel("oDataModel").setProperty("/Reason", "");

			return this.oForwardDialog;
		},

		/**
		 * 
		 */
		onAfterOpenForwardDialog: function() {
		},

		/**
		 * forward the contract
		 */
		onForward: function(oEvent) {
			var sTitle = this.getResourceBundle().getText("oaForwardError");
			var sText = "";

			var dlgData = this.getModel().getData();       
			var oData = this.getModel("oDataModel").oData;
			//var oSspData = this.getModel("oDataModelOA").getData(); // no longer user

			if (dlgData.DelegateID === "" || oData.Reason === "") {
				sText = this.getResourceBundle().getText("oaForwardErrorMandatoryData");
			} else {
				if (dlgData.DelegateID === oData.Requestor) {
					sText = this.getResourceBundle().getText("oaForwardErrorInvalidApprover1");
				} else {
					if (dlgData.DelegateID === oData.Recipient) {
						sText = this.getResourceBundle().getText("oaForwardErrorInvalidApprover2", [oData.Recipient]);
					}
				}
			}

			if (sText === "") {
				this.getModel("oDataModelOA").setProperty("/ApprovalDetails/DelegateID", dlgData.DelegateID);
				this.saveDocument(ACTIONS.FORWARD);
			} else {
				sap.m.MessageBox.error(sText,{
					title: sTitle,
					initialFocus: null,
					onClose: function(sAction){
					}
				});
			} 
		},

		/**
		 * reject the contract
		 */
		onReject: function() {

			var oController = this;
			oController.oActionDialog = new sap.m.Dialog({
				title: 'Reject Confirmation',
				state: 'Warning',
				type: 'Message',
				resizable: true,
				draggable: true,
				stretch: '{= !!${device>/system/phone}}',
				content: [
					new sap.m.Label({ text: 'Please provide a reason for rejecting the request?', labelFor: 'submitDialogTextarea'}),
					new sap.m.TextArea('rejectReasonText', {
						liveChange: function(oEvent) {
							var sText = oEvent.getParameter('value');
							var parent = oEvent.getSource().getParent();

							parent.getBeginButton().setEnabled(sText.length > 0);
						},
						width: '100%',
						value: '{oDataModel>/Reason}',
						placeholder: 'Rejection Reason (required)'
					})
					],
					beginButton: new sap.m.Button({
						text: 'Reject',
						enabled: false,
						press: function () {
							oController.saveDocument(ACTIONS.REJECT);
						}
					}),
					endButton: new sap.m.Button({
						text: 'Cancel',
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
		 * perform the specified sAction (approve, forward or reject) 
		 */
		saveDocument: function (sAction) {

			var oViewModel = this.getModel("detailOAModel");
			oViewModel.setProperty("/busy", true);

			var oSspData = this.getModel("oDataModelOA").getData(); 
			var oData = this.getModel("oDataModel").oData;
			oData.Action = sAction;
			oData.Recipient = oSspData.ApprovalDetails.DelegateID;

			var sTitle = "";
			var sText = "";

			// odata create (post)
			var oModel = this.getOwnerComponent().getModel();
			oModel.create("/Approvals", oData, {
				success: function (oResult, oResponse) {
					oViewModel.setProperty("/busy", false);

					var oJsonModel = new JSONModel();
					oJsonModel.setData(oResult);
					this.setModel(oJsonModel, "oDataModel");

					var uploadCollection = this.getById("uploadCollection");
					var url = oSspData.__metadata.uri + "/Attachments";

					uploadCollection.setUploadUrl(url);
					uploadCollection.attachmentPromise = jQuery.Deferred();

					if(uploadCollection._aFileUploadersForPendingUpload.length === 0){
						uploadCollection.attachmentPromise.resolve();
					}
					else{
						uploadCollection.attachmentCount = 0;
						uploadCollection.upload();
					}

					uploadCollection.attachmentPromise.then(function(){

						uploadCollection.attachmentPromise = null;
						uploadCollection.destroyItems();
						uploadCollection.removeAllAggregation("items");

						var docObj = {};
						docObj[this.mainKey] = oData.ApprovalKey;
						var sDocPath = this.sspModel.createKey(this.mainDocEntitySet, docObj);
						var url1 = "/" + sDocPath + "/Attachments";

						var attachReadPromise = jQuery.Deferred();
						//read attachments after upload is complete
						var createViewController = this.embeddedView.getController();
						createViewController.readAttachments(url1, attachReadPromise);
						attachReadPromise.then(function(attachData){
							//this.busyDialog.close();
							// viewModel.setProperty("/busy", false);

							this.getModel().getData().Attachments = attachData;
							this.getModel().updateBindings();
						}.bind(this));
					}.bind(this));


					switch (sAction) {
					case ACTIONS.APPROVE:
						sTitle = this.getResourceBundle().getText("oaApprovedSuccessTitle");
						sText = this.getResourceBundle().getText("oaApprovedSuccessText", [oResult.ApprovalKey]);
						sap.m.MessageBox.success(sText,{
							title: sTitle,
							initialFocus: null,
							onClose: function(sAction) {
								this.onCloseDetailPress();
							}.bind(this)
						});
						break;
					case ACTIONS.FORWARD:
						sTitle = this.getResourceBundle().getText("oaForwardCompleteTitle");
						sText = this.getResourceBundle().getText("oaForwardCompleteText", [oResult.ApprovalKey, oResult.Recipient]);
						sap.m.MessageBox.success(sText,{
							title: sTitle,
							initialFocus: null,
							onClose: function(sAction) {
								this.getForwardDialog().close();
								this.onCloseDetailPress();
							}.bind(this)
						});
						break;
					case ACTIONS.REJECT:
						sTitle = this.getResourceBundle().getText("oaRejectedTitle");
						sText = this.getResourceBundle().getText("oaRejectedText", [oResult.ApprovalKey]);
						sap.m.MessageBox.warning(sText,{
							title: sTitle,
							initialFocus: null,
							onClose: function(sAction) {
								this.oActionDialog.close();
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
		/* begin: internal methods                                     */
		/* =========================================================== */

		/**
		 * Binds the view to the object path and expands the aggregated line items.
		 * @function
		 * @param {sap.ui.base.Event} oEvent pattern match event in route 'object'
		 * @private
		 */
		_onObjectMatched : function (oEvent) {

			this.getModel("appView").setProperty("/layout", "TwoColumnsMidExpanded");
			this.getModel("appView").setProperty("/actionButtonsInfo/midColumn/fullScreen", false);
			this.getModel("appView").setProperty("/previousLayout", "MidColumnFullScreen");

			var sApprType = oEvent.getParameter("arguments").apprType;
			var sApprId = oEvent.getParameter("arguments").apprId;
			this.sspModel.metadataLoaded().then( function() {
				this._bindView(sApprType, sApprId);
			}.bind(this));
		},

		/**
		 * Binds the view to the object path. Makes sure that detail view displays
		 * a busy indicator while data for the corresponding element binding is loaded.
		 * @function
		 * @param {string} sObjectPath path to the object to be bound to the view.
		 * @private
		 */
		_bindView : function (sApprType, sApprId) {

			var oViewModel = this.getModel("detailOAModel");
			oViewModel.setProperty("/busy", true);

			this.getModel("viewModel").setData({
				displayMode: true,
				enableEdit: false,
				isDelegate: false,
				isDAO: false,
				currentDelegate: "",
				vhDisplay : {
					DelegateName : "" 
				}
			});

			var oModel = this.getOwnerComponent().getModel();
			var sPath = oModel.createKey("/Approvals", {
				ApprovalType: sApprType,
				ApprovalId: sApprId
			});			
			
			oModel.read(sPath, {
				success: function(oData) {
					var oJsonModel = new JSONModel();
					oJsonModel.setData(oData);
					this.setModel(oJsonModel, "oDataModel");			

					var createViewController = this.embeddedView.getController();
					createViewController.mainModel = this.sspModel;
					createViewController[this.embeddedBindingMethod](oData.ApprovalKey).then(function(oData1) {
						if (oData1) {
							var sType = this.getDocType(oData1.IsContractOnly);
							var sTitle = this.getResourceBundle().getText(sType);
							this.getModel("detailOAModel").setProperty("/oaPageTitle", sTitle); 

							oJsonModel = new JSONModel();
							oJsonModel.setData(oData1);
							this.setModel(oJsonModel, "oDataModelOA");                 
						}
						oViewModel.setProperty("/busy", false);
					}.bind(this));

				}.bind(this),
				error: function (oError) {
					oViewModel.setProperty("/busy", false);
				}
			});			

			// set highlighted line in list to match selected object			
			this.getOwnerComponent().oListSelector.selectAListItem(sPath);
		},

		_onBindingChange : function () {
			var oView = this.getView();
			var oViewModel = this.getModel("detailOAModel");
			var oElementBinding = oView.getElementBinding();

			// No data for the binding
			if (!oElementBinding.getBoundContext()) {
				this.getRouter().getTargets().display("objectNotFound");
				return;
			}

			oViewModel.setProperty("/busy", false);
		},

		_onMetadataLoaded : function () {
			var iOriginalViewBusyDelay = this.getView().getBusyIndicatorDelay(),
			oViewModel = this.getModel("detailOAModel");
			oViewModel.setProperty("/delay", 0);
			oViewModel.setProperty("/busy", true);
			oViewModel.setProperty("/delay", iOriginalViewBusyDelay);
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