import { OrbitControls as Theirs } from 'three/examples/jsm/controls/OrbitControls.js';

// Three's own controls, except that they let go of the page at the end. They listen for a key on the page itself, and look
// for the page through the canvas when they stop; but by then the canvas has been taken off it, so they went on listening
// for ever, and kept everything that was shown (the whole land of a map, say) in memory with them.
export class OrbitControls extends Theirs {
  connect() { super.connect(); this._page = this.domElement.getRootNode(); }

  disconnect() {
    super.disconnect(); const how = { capture: true };
    this._page?.removeEventListener('keydown', this._interceptControlDown, how); this._page?.removeEventListener('keyup', this._interceptControlUp, how);
  }
}
