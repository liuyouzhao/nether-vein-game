// paperDollTest: a temporary panel to test the Paper Doll inside the game. It
// shows or hides every Layer of a party member. It only changes the picture,
// never attributes or combat. To remove it, delete this file and its uses.
((NV) => {
  const { SLOTS, EQUIPMENT } = NV;

  const STYLE = `
    #paperDollTest { position: absolute; right: 20px; top: 224px; width: 250px; padding: 12px;
      max-height: calc(100vh - 300px); overflow-y: auto; pointer-events: auto; font-size: 12px; }
    #paperDollTest header { display: flex; justify-content: space-between; align-items: center; margin-bottom: 8px; font-size: 14px; }
    #paperDollTest button { padding: 4px 8px; margin: 0 3px 3px 0; font-size: 12px; }
    #paperDollTest button.on { border-color: #ffdb82; color: #ffdb82; }
    #paperDollTest label { display: grid; grid-template-columns: 18px 1fr auto; gap: 4px; align-items: center; padding: 3px 0; cursor: pointer; }
    #paperDollTest input { margin: 0; accent-color: #c79a55; }
    #paperDollTest small { color: #a89d8f; }
    @media (max-width: 950px), (max-height: 620px) {
      #paperDollTest { right: 8px; top: 8px; max-height: calc(100vh - 130px); }
    }`;

  // members() returns [{ name, doll }]. onChange() is called after every change.
  function createPaperDollTest({ parent, members, onChange }) {
    const style = document.createElement("style"), box = document.createElement("div");
    style.textContent = STYLE;
    document.head.append(style);
    box.id = "paperDollTest";
    box.className = "panel";
    box.hidden = true;
    parent.append(box);
    let chosen = 0;

    const make = (tag, text = "") => Object.assign(document.createElement(tag), { textContent: text });
    function button(text, press) {
      const b = make("button", text);
      b.onclick = press;
      return b;
    }
    function status(l) {
      if (l.off) return "Off";
      return l.hiddenBy ? "Hidden by " + EQUIPMENT[l.hiddenBy].name : "";
    }
    function show() {
      if (box.hidden) return;
      const party = members();
      chosen = Math.min(chosen, party.length - 1);
      const { doll } = party[chosen], head = make("header"), tabs = make("div");
      head.append(make("b", "Paper Doll Test"), button("×", toggle));
      party.forEach(({ name }, i) => {
        const tab = button(name, () => {
          chosen = i;
          show();
        });
        tab.classList.toggle("on", i === chosen);
        tabs.append(tab);
      });
      const change = (edit) => {
        edit();
        show();
        onChange();
      };
      // Slots from head to hands, with the outer Layers first.
      const layers = doll.layers();
      const rows = Object.keys(SLOTS).flatMap((slot) => layers.filter((l) => l.slot === slot).reverse()).map((l) => {
        const row = make("label"), check = make("input");
        check.type = "checkbox";
        check.checked = !l.off;
        check.onchange = () => change(() => doll.setShown(l.slot, l.layer, check.checked));
        row.append(check, make("span", EQUIPMENT[l.id].name), make("small", status(l)));
        return row;
      });
      const all = (shown) => () => change(() => layers.forEach((l) => doll.setShown(l.slot, l.layer, shown)));
      const scroll = box.scrollTop;
      box.replaceChildren(head, tabs, ...rows, button("Show all", all(true)), button("Hide all", all(false)));
      box.scrollTop = scroll;
    }
    function toggle() {
      box.hidden = !box.hidden;
      show();
    }
    return { toggle, refresh: show };
  }

  Object.assign(NV, { createPaperDollTest });
})((globalThis.NV ??= {}));
