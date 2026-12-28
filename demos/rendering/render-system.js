// The render system. It collects what should be drawn in one picture, sorts it
// by depth and gives it to a Render adapter. It knows nothing about equipment,
// and it does not know how anything looks.
//
// A Render adapter turns the items into a picture. It has these methods:
//   begin(view)                 starts a picture; view: { x, y, zoom }
//   drawFigure(figure, x, y)    draws one character; x, y is the ground point
//                               between the feet, before the view is applied
//   end()                       finishes the picture
//
// A figure has: facing, animation, frame, bodyType, build, face, scale, attackHand
// and layers. The layers are sorted from back to front, and each one has a slot, an
// art name and a tint. An adapter with images can draw them one after another.
((NV) => {
  const METHODS = { figure: "drawFigure" };

  class RenderSystem {
    constructor(adapter) {
      this.useAdapter(adapter);
      this.items = [];
    }
    useAdapter(adapter) {
      for (const method of ["begin", ...Object.values(METHODS), "end"])
        if (typeof adapter[method] !== "function") throw new Error("The render adapter has no " + method + "()");
      this.adapter = adapter;
    }
    // project turns a world position into a position on the picture.
    begin(view = { x: 0, y: 0, zoom: 1 }, project = (p) => p) {
      this.view = view;
      this.project = project;
      this.items = [];
    }
    submit(item) {
      if (!METHODS[item.kind]) throw new Error("Unknown item: " + item.kind);
      this.items.push({ item, ...this.project(item.at) });
    }
    // Farther items are drawn first. Items at the same depth keep their order.
    end() {
      this.adapter.begin(this.view);
      this.items.sort((a, b) => a.y - b.y);
      for (const { item, x, y } of this.items) this.adapter[METHODS[item.kind]](item, x, y);
      this.adapter.end();
    }
  }

  Object.assign(NV, { RenderSystem });
})((globalThis.NV ??= {}));
