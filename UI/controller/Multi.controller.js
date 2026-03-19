sap.ui.define([
	"./BaseController",
	"sap/ui/model/json/JSONModel"
], function (BaseController, JSONModel) {
	"use strict";
	
	return BaseController.extend("au.gov.defence.roman.zfss.appr.controller.Multi", {	

		/**
		 * 
		 */
		onInit: function() {
			var oEventBus = sap.ui.getCore().getEventBus();
			oEventBus.subscribe("DetailMultiChannel", "onMultiBindingChange", this._onBindingChange, this);
		},
						
		/**
		 * 
		 */
		_onBindingChange : function (sChannelId, sEventId, oData, oListener) {

			//var oController = oListener;
			var oController = this;
			var oModel = oController.getOwnerComponent().getModel("fss");
			var iRequestId = parseInt(oData.RequestId);
			
			var sPath = oModel.createKey("/MCRequests", {
				RequestID: iRequestId
			});			
			
			oController.getView().bindElement({
				path: sPath,
				model: "fss",
				events: {
					dataReceived: function (oResponse) {
						
						var oData = oResponse.getParameters("data");
						if (oData) {							
							var oJsonModel = new JSONModel();
							oJsonModel.setData(oData.data);
							oController.setModel(oJsonModel, "detailView");
						}
						
						//sap.m.MessageToast.show("Bound: " + oData.data);
					}
				}
			});			
			
			
		}		

	});

});