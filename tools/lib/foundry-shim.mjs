/**
 * Minimal stand-ins for the Foundry primitive extensions which module/const files call while they
 * are being evaluated. Import this before importing anything from module/const.
 */
if ( !String.prototype.capitalize ) {
  Object.defineProperty(String.prototype, "capitalize", {
    value: function() {
      return this.length ? this.charAt(0).toUpperCase() + this.slice(1) : "";
    },
    configurable: true,
    writable: true
  });
}
