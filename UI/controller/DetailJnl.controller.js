sap.ui.define([
	"./BaseController",
	"../model/formatter",	
	"sap/ui/model/json/JSONModel",	
	"sap/m/FormattedText",
	"sap/m/MessageBox",	
	], function (BaseController, formatter, JSONModel, FormattedText, MessageBox) {
	"use strict";

	var ACTIONS = Object.freeze({
		"APPROVE"     : "53",
		"REJECT"      : "57",
		"REFRESH"     : "61"
	});	

	return BaseController.extend("au.gov.defence.roman.zfss.appr.controller.DetailJnl", {

		formatter: formatter,		
		
		/* =========================================================== */
		/* lifecycle methods                                           */
		/* =========================================================== */

		/**
		 * @public
		 */
		onInit: function () {

			// routing pattern matching
			this.getRouter().getRoute("object_3000").attachPatternMatched(this._onObjectMatched, this);

			// viewModel
			var oViewModel = new JSONModel({
				busy: false,
				delay: 0,
				comment: "",
				currentApprover: "",				
				editMode: false,
				itemMaxNo: 0,
				itemCount: 0,
				itemDRTotal: 0,
				itemCRTotal: 0,
				foreign_curr: false,
				fc_display: false,
				fc_spot_rate: false				
			});			
			this.setModel(oViewModel, "viewModel");	
			
			// Default model
			this.setModel(new JSONModel({}));

			// JNL model
			this.jnlModel = this.getOwnerComponent().getModel("jnl");
		},

		/**
		 * approve the contract
		 */
		onApprove: function(bApprove) {
			var sAction = "";
			var sTitle = "";
			var sText = "";
			var oData = this.getModel("apprModel").oData;
			
			if (bApprove === true) {
				sAction = ACTIONS.APPROVE;
				sTitle = this.getResourceBundle().getText("jnlConfirmApprovalTitle");
				sText= this.getResourceBundle().getText("jnlConfirmApprovalText", [oData.ApprovalKey]);
			} else {
				sAction = ACTIONS.REJECT;
				sTitle = this.getResourceBundle().getText("jnlConfirmRejectionTitle");
				sText= this.getResourceBundle().getText("jnlConfirmRejectionText", [oData.ApprovalKey]);				
			}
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
						sTitle = this.getResourceBundle().getText("jnlApprovedTitle");
						sText = this.getResourceBundle().getText("jnlApprovedText", [oResult.ApprovalKey]);
						sap.m.MessageBox.success(sText,{
							title: sTitle,
							initialFocus: null,
							onClose: function(sAction) {
								this.onCloseDetailPress();
							}.bind(this)
						});
						break;
					case ACTIONS.REJECT:
						sTitle = this.getResourceBundle().getText("jnlRejectedTitle");
						sText = this.getResourceBundle().getText("jnlRejectedText", [oResult.ApprovalKey]);
						sap.m.MessageBox.warning(sText,{
							title: sTitle,
							initialFocus: null,
							onClose: function(sAction) {
								//this.oActionDialog.close();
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
		/* More info dialog on line item                               */
		/* =========================================================== */		

		/**
		 * open item more data dialog
		 */
		onItemMoreOpen: function(oEvent) {
			var oViewModel = this.getModel("viewModel");

			var oSource = oEvent.getSource();
			var oBindingContext = oSource.getBindingContext("itemModel");
			var sPath = oBindingContext.getPath();
			var iIndex = sPath.substr(1);
			var oItem = this.getModel("itemModel").getProperty("/")[iIndex];

			var oSelectedItemModel = new JSONModel();
			oSelectedItemModel.setData(oItem);
			this.setModel(oSelectedItemModel, "selItemModel");

			this.getItemMoreDialog().open();
		},


		/**
		 * close item more data dialog
		 */
		onItemMoreClose: function() {
			this.getItemMoreDialog().close();
		},

		/**
		 * return the dialog (create if necessary)
		 */
		getItemMoreDialog: function () {
			if (! this.oItemMoreDialog) {
				this.oItemMoreDialog = sap.ui.xmlfragment("au.gov.defence.roman.zfss.jnl.view.ObjectMore", this);
				this.oItemMoreDialog.setEscapeHandler(function(oEscHandler) {oEscHandler.reject(); });
				this.getView().addDependent(this.oItemMoreDialog);
			}
			return this.oItemMoreDialog;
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
			var sApprType = oEvent.getParameter("arguments").apprType;
			var sApprId = oEvent.getParameter("arguments").apprId;
			this._bindView(sApprType, sApprId);						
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
					
					var aDocKey = oData.ApprovalKey.split("-");
										
					var sJnlPath = this.jnlModel.createKey("/Documents", {
						CompCode: aDocKey[0],
						AcDocNo: aDocKey[1],
						FiscYear: aDocKey[2]
					});					
										
					this.jnlModel.read(sJnlPath, {
						urlParameters: {"$expand": "Items,Attachments" },
						success: function(oJnlData) {
							// bind jnl
							this.getModel().setData(oJnlData);
							this.getView().bindElement({path: "/"});

							var oItemModel = new JSONModel();
							oItemModel.setData(oJnlData.Items.results);
							oItemModel.setSizeLimit(1000);
							this.setModel(oItemModel, "itemModel");

							var iMaxNo = 0;
							var iTotalDR = 0;
							var iTotalCR = 0;

							for (var i = 0; i < oJnlData.Items.results.length; i++) {
								if (Number(oJnlData.Items.results[i].ItemnoAcc) > iMaxNo) {
									iMaxNo = Number(oJnlData.Items.results[i].ItemnoAcc);
								}
								iTotalDR += Number(oJnlData.Items.results[i].DebitAmount);
								iTotalCR += Number(oJnlData.Items.results[i].CreditAmount);
							}

							oViewModel.setProperty("/itemMaxNo", iMaxNo);
							oViewModel.setProperty("/itemCount", oJnlData.Items.results.length);
							oViewModel.setProperty("/itemDRTotal", iTotalDR);
							oViewModel.setProperty("/itemCRTotal", iTotalCR);
							
							var oAttModel = new JSONModel();
							oAttModel.setData(oJnlData.Attachments.results);
							this.setModel(oAttModel, "attModel");								

						}.bind(this),

						error: function (oError) {
							oViewModel.setProperty("/busy", false);
						}						
					});
					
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
			
			oViewModel.setProperty("/busy", false);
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