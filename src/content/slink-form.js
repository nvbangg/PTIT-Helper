(() => {
  "use strict";

  const ID = "ptit-helper-form";
  const KEY = "slinkFormLevels";
  const SELECTOR = 'input[type="radio"], input[type="checkbox"]';
  const levels = { checkbox: "first", radio: "first" };
  if (document.getElementById(ID)) return;

  const visible = (el) => !el.closest('[hidden], [inert], [aria-hidden="true"]') &&
    el.getClientRects().length > 0 && getComputedStyle(el).visibility === "visible";
  const disabled = (el) => el.matches(":disabled") || el.closest('[aria-disabled="true"]');
  const scope = () => [...document.querySelectorAll('.ant-modal, .ant-drawer-content, [role="dialog"]')]
    .filter(visible).at(-1) || document;

  const groups = (root = scope()) => {
    const containers = new Map();
    for (const input of root.querySelectorAll(SELECTOR)) {
      if (!visible(input) || input.closest("thead, .ant-table-selection-column")) continue;
      const row = input.closest('tr, [role="row"]');
      const container = row?.closest("form, .ant-form") ? row :
        input.closest('.ant-radio-group, .ant-checkbox-group, [role="radiogroup"], fieldset') ||
        (input.type === "radio" && input.name ? input.form || root : input.closest(".ant-form-item"));
      if (!container) continue;
      const key = `${input.type}:${input.type === "radio" ? input.name : ""}`;
      if (!containers.has(container)) containers.set(container, new Map());
      const entries = containers.get(container);
      if (!entries.has(key)) entries.set(key, { container, key, inputs: [] });
      entries.get(key).inputs.push(input);
    }
    return [...containers.values()].flatMap((entries) => [...entries.values()])
      .filter(({ inputs }) => inputs.filter((input) => input.value !== "traLoiKhac").length > 1 &&
        inputs.some((input) => !disabled(input)));
  };
  const read = (group) => group.inputs.every((input) => input.isConnected) ? group.inputs :
    groups(group.container).find((entry) => entry.container === group.container && entry.key === group.key)?.inputs || [];
  const pick = (inputs, level) => inputs.filter((input) => input.value !== "traLoiKhac")
    .at(level === "last" ? -1 : 0);
  const settle = () => new Promise((resolve) => setTimeout(resolve, 0));
  const paint = () => new Promise((resolve) => {
    if (document.hidden) setTimeout(resolve, 0);
    else requestAnimationFrame(() => setTimeout(resolve, 0));
  });

  const host = document.createElement("div");
  host.id = ID;
  host.hidden = true;
  const ui = host.attachShadow({ mode: "open" });
  ui.innerHTML = `
    <style>
      :host { all: initial; position: fixed; right: 16px; bottom: 20px; z-index: 2147483647;
        width: max-content; max-width: calc(100vw - 16px);
        font: 13px/1.4 system-ui, sans-serif; color: #0f172a; color-scheme: light; }
      :host([hidden]), [hidden] { display: none !important; }
      .box, .options { padding: 8px; border: 1px solid #e2e8f0; border-radius: 8px;
        background: white; box-shadow: 0 3px 16px #0f172a26; }
      .actions, label { display: flex; align-items: center; gap: 8px; }
      button, select, summary { font: inherit; cursor: pointer; }
      button { min-height: 44px; padding: 7px 10px; border: 0; border-radius: 5px; background: #c82027; color: white; }
      button:disabled { opacity: .6; cursor: wait; }
      .drag { width: 24px; padding: 0; background: #f1f5f9; color: #475569;
        font-size: 22px; cursor: grab; touch-action: none; user-select: none; }
      .drag:active { cursor: grabbing; }
      details { position: relative; }
      summary { display: grid; place-items: center; box-sizing: border-box; width: 44px; height: 44px;
        list-style: none; font-size: 24px; border: 1px solid #cbd5e1; border-radius: 6px; background: #f1f5f9; color: #334155; }
      summary:hover, details[open] summary { background: #e2e8f0; border-color: #94a3b8; }
      button:focus-visible, summary:focus-visible { outline: 2px solid #2563eb; outline-offset: 2px; }
      summary::-webkit-details-marker { display: none; }
      .options { position: absolute; right: 0; bottom: calc(100% + 16px); width: 200px; }
      details.below .options { bottom: auto; top: calc(100% + 16px); }
      label + label { margin-top: 8px; }
      select { margin-left: auto; padding: 3px; color: inherit; background: white; border: 1px solid #cbd5e1; border-radius: 4px; }
      p { max-width: 220px; margin: 6px 0 0; color: #b91c1c; }
    </style>
    <div class="box">
      <div class="actions">
        <button type="button" class="drag" aria-label="Di chuyển nút nổi" title="Kéo để di chuyển">⠿</button>
        <button type="button" class="fill">Tự động điền form</button>
        <details>
          <summary aria-label="Cài đặt mức điền" title="Cài đặt mức điền">⚙</summary>
          <div class="options">
            <label>Ô tích <select name="checkbox" aria-label="Mức chọn ô tích">
              <option value="first">Mức đầu tiên</option><option value="last">Mức cuối cùng</option>
            </select></label>
            <label>Nút tròn <select name="radio" aria-label="Mức chọn nút tròn">
              <option value="first">Mức đầu tiên</option><option value="last">Mức cuối cùng</option>
            </select></label>
          </div>
        </details>
      </div>
      <p role="alert" hidden></p>
    </div>`;
  const button = ui.querySelector(".fill");
  const drag = ui.querySelector(".drag");
  const options = ui.querySelector("details");
  const error = ui.querySelector("p");
  const selects = [...ui.querySelectorAll("select")];
  let running = false;
  let timer;
  let position;
  let dragOffset;

  const move = (x, y) => {
    const rect = host.getBoundingClientRect();
    position = {
      x: Math.floor(Math.max(8, Math.min(x, innerWidth - rect.width - 8))),
      y: Math.floor(Math.max(8, Math.min(y, innerHeight - rect.height - 8)))
    };
    if (host.style.left === `${position.x}px` && host.style.top === `${position.y}px`) return;
    Object.assign(host.style, { left: `${position.x}px`, top: `${position.y}px`, right: "auto", bottom: "auto" });
  };
  const placeOptions = () => {
    if (options.open) options.classList.toggle("below",
      options.getBoundingClientRect().top < ui.querySelector(".options").offsetHeight + 24);
  };
  options.addEventListener("toggle", placeOptions);
  drag.addEventListener("pointerdown", (event) => {
    if (event.button !== 0 || !event.isPrimary) return;
    options.open = false;
    const rect = host.getBoundingClientRect();
    dragOffset = { x: event.clientX - rect.left, y: event.clientY - rect.top };
    drag.setPointerCapture(event.pointerId);
    event.preventDefault();
  });
  drag.addEventListener("pointermove", (event) => {
    if (dragOffset) move(event.clientX - dragOffset.x, event.clientY - dragOffset.y);
  });
  drag.addEventListener("pointerup", (event) => {
    if (drag.hasPointerCapture(event.pointerId)) drag.releasePointerCapture(event.pointerId);
  });
  drag.addEventListener("lostpointercapture", () => { dragOffset = null; });
  window.addEventListener("resize", () => {
    if (host.hidden) return;
    if (position) move(position.x, position.y);
    placeOptions();
  });

  for (const select of selects) {
    select.value = levels[select.name];
    select.addEventListener("change", () => {
      select.dataset.changed = "true";
      levels[select.name] = select.value;
      error.hidden = true;
      chrome.storage.local.set({ [KEY]: { ...levels } }).catch(() => {});
    });
  }
  chrome.storage.local.get(KEY).then((data) => {
    for (const select of selects) {
      const saved = data[KEY]?.[select.name];
      if (!select.dataset.changed && (saved === "first" || saved === "last")) select.value = levels[select.name] = saved;
    }
  }).catch(() => {});

  const refresh = () => {
    if (running) return;
    const types = new Set(groups().map(({ inputs }) => inputs[0].type));
    if (host.hidden !== !types.size) host.hidden = !types.size;
    for (const select of selects) select.parentElement.hidden = !types.has(select.name);
    if (host.hidden) { options.open = false; error.hidden = true; }
    else if (position) move(position.x, position.y);
  };
  const schedule = () => {
    if (!timer) timer = setTimeout(() => { timer = null; refresh(); }, 150);
  };

  button.addEventListener("click", async () => {
    if (running) return;
    running = button.disabled = true;
    button.textContent = "Đang điền form…";
    button.setAttribute("aria-busy", "true");
    options.open = false;
    error.hidden = true;
    const root = scope();
    const url = location.href;
    const selectedLevels = { ...levels };
    let failed = 0;
    try {
      await paint();
      if (location.href !== url || scope() !== root) return;
      const questions = groups(root);
      let deadline = performance.now() + 12;
      for (const group of questions) {
        if (location.href !== url || !root.isConnected) break;
        const level = selectedLevels[group.inputs[0].type];
        let inputs = read(group);
        let target = pick(inputs, level);
        if (!target || disabled(target) || inputs.some((input) => input.checked && disabled(input))) {
          failed++;
          continue;
        }
        if (target.type === "checkbox") {
          for (let i = 0; i < inputs.length; i++) {
            inputs = read(group);
            if (inputs[i]?.checked && inputs[i] !== pick(inputs, level) && !disabled(inputs[i])) {
              inputs[i].click();
            }
          }
        }
        target = pick(read(group), level);
        if (target && !disabled(target) && !target.checked) {
          target.click();
        }
        if (performance.now() >= deadline) {
          await paint();
          if (location.href !== url || scope() !== root) return;
          deadline = performance.now() + 12;
        }
      }
      await settle();
      if (location.href !== url || scope() !== root) return;
      failed = questions.filter((group) => {
        const inputs = read(group);
        return !pick(inputs, selectedLevels[group.inputs[0].type])?.checked ||
          inputs.filter((input) => input.checked).length !== 1;
      }).length;
    } catch {
      failed++;
    } finally {
      error.textContent = failed ? `Không thể điền ${failed} câu. Hãy kiểm tra câu đang khóa hoặc đã thay đổi.` : "";
      error.hidden = !failed;
      button.textContent = "Tự động điền form";
      button.removeAttribute("aria-busy");
      running = button.disabled = false;
      refresh();
    }
  });

  document.body.append(host);
  new MutationObserver(schedule).observe(document.body, {
    childList: true, subtree: true, attributes: true,
    attributeFilter: ["class", "style", "hidden", "disabled", "aria-hidden", "aria-disabled", "open"]
  });
  window.addEventListener("hashchange", schedule);
  window.addEventListener("popstate", schedule);
  refresh();
})();
