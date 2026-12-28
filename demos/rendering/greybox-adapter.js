// The Greybox Render adapter: draws every item with code, on a 2D canvas.
((NV) => {
  const { GreyboxFigure, GREYBOX_ART } = NV;

  class GreyboxAdapter {
    constructor(canvas) {
      this.canvas = canvas;
      this.ctx = canvas.getContext("2d");
    }
    begin({ x, y, zoom }) {
      const { ctx, canvas } = this;
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      ctx.save();
      ctx.lineCap = ctx.lineJoin = "round";
      ctx.translate(x, y);
      ctx.scale(zoom, zoom);
    }
    drawFigure(figure, x, y) {
      const { ctx } = this;
      ctx.save();
      ctx.translate(x, y);
      ctx.scale(figure.scale, figure.scale);
      const model = new GreyboxFigure(ctx, figure);
      const lying = Math.sin(model.pose.fall);
      const [sx, sy] = model.screen([0, 0, 24 * lying]);
      ctx.fillStyle = "#05050b88";
      ctx.beginPath();
      ctx.ellipse(lying ? sx : 0, lying ? sy + 5 * lying : 0, 15 + 9 * lying, 7 + 3 * lying, 0, 0, Math.PI * 2);
      ctx.fill();
      figure.layers.forEach((layer, n) => {
        const art = GREYBOX_ART[layer.art];
        if (!art) throw new Error("The Greybox adapter cannot draw " + layer.art);
        art(model, layer.tint, n, layer.slot);
      });
      model.draw();
      ctx.restore();
    }
    end() {
      this.ctx.restore();
    }
  }

  Object.assign(NV, { GreyboxAdapter });
})((globalThis.NV ??= {}));
