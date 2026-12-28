/**
 * The title over Shopify's checkout sheet on Android. Checkout Kit takes it from one string resource, so it can't follow
 * the app's language, and "Checkout" stayed English over a French or Arabic checkout. The app's name reads the same in all
 * three. iOS takes a translated title from CheckoutSheetProvider.
 *
 * Native: only a new binary carries it, never an over-the-air update.
 */
const { AndroidConfig, withStringsXml } = require("expo/config-plugins");

module.exports = function withCheckoutSheetTitle(config) {
  return withStringsXml(config, (strings) => {
    strings.modResults = AndroidConfig.Strings.setStringItem(
      [{ $: { name: "checkout_web_view_title", translatable: "false" }, _: config.name }],
      strings.modResults,
    );
    return strings;
  });
};
