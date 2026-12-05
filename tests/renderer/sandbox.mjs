export async function sandbox(record) {
  const { aY: getEngine } = await import('/assets/runtime-BHyCMfYu.js');
  const { testRuntime } = await import('/assets/App-BmOPtlLX.js');
  const engine = getEngine();
  const game = document.createElement('div');
  game.style.cssText = 'position:fixed;inset:0;';
  document.body.append(game);
  const check = (condition, message) => { if (!condition) throw new Error(message); };
  check(await engine.init(game), 'engine not initialized');
  testRuntime.attachEngine(engine);
  await testRuntime.initFromStorage();
  engine.enterSandbox();
  engine.clearAll();
  const draw = (x, y, bx, by, cls = 'street') => {
    const dir = Math.atan2(by - y, bx - x);
    check(engine.commitEdit({
      kind: 'draw',
      cls,
      points: [{ x, y, z: 0, dir }, { x: bx, y: by, z: 0, dir }],
      sections: [{ fwd: 1, back: 0 }],
    }), 'fixture road refused');
  };
  draw(-100, 0, 0, 0);
  draw(80, 80, 80, 180);
  engine.setRoad('street-1-one');
  performance.clearResourceTimings();
  await testRuntime.installRecord(record);
  check(testRuntime.active.has(record.id), 'mod activation failed: ' + testRuntime.errors.get(record.id));
  const host = document.createElement('div');
  document.body.append(host);
  const widget = testRuntime.hudWidgets.find(widget => widget.modId === record.id);
  widget.render(host);
  const card = host.querySelector('section');
  const button = name => [...card.querySelectorAll('button')].find(button => button.textContent === name);
  const status = () => card.querySelector('[role=status]').textContent;
  const state = () => JSON.stringify(engine.groundShot());
  const undoDepth = () => engine.history.undoStack.length;
  const activate = () => window.dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyP', key: 'p', bubbles: true, cancelable: true }));
  const click = (x, y) => engine.dispatchTool('down', x, y, false);
  const delay = () => new Promise(resolve => setTimeout(resolve, 50));
  const until = async condition => {
    for (let i = 0; i < 320; i++) {
      if (condition()) return;
      await delay();
    }
    throw new Error('timed out: ' + status());
  };
  const select = () => {
    activate();
    check(!card.hidden, 'shortcut did not show Path');
    click(80, 80);
    check(status().startsWith('Click the open exit'), 'reversed direction was accepted: ' + status());
    click(0, 0);
    check(status().startsWith('Click the end traffic enters'), 'source not captured: ' + status());
    click(80, 80);
    check(!button('Search').hidden, 'destination not captured: ' + status());
  };

  const baseline = state();
  const initialDepth = undoDepth();
  select();
  button('Search').click();
  button('Cancel').click();
  await delay();
  check(card.hidden && button('Build').hidden && state() === baseline && undoDepth() === initialDepth, 'cancel mutated map/history or revived search');

  select();
  button('Search').click();
  await until(() => !button('Search').disabled);
  check(!button('Build').hidden, 'native evaluation did not accept a path: ' + status());
  check(state() === baseline && undoDepth() === initialDepth, 'search mutated map or history');
  const quote = card.querySelector('.precision-result').textContent;
  const position = engine.worldToScreen(40, 20, 0);
  const overlay = document.createElement('canvas');
  overlay.width = window.innerWidth;
  overlay.height = window.innerHeight;
  const ctx = overlay.getContext('2d');
  testRuntime.overlayLayers.find(layer => layer.modId === record.id).draw({ ctx, worldToScreen: (x, y, z) => engine.worldToScreen(x, y, z) });
  check(ctx.getImageData(0, 0, overlay.width, overlay.height).data.some((value, i) => i % 4 === 3 && value > 0), 'Path overlay did not paint');
  const length = card.querySelector('[name=length]');
  length.value = '10';
  length.dispatchEvent(new Event('input', { bubbles: true }));
  check(button('Build').hidden, 'settings did not invalidate accepted draft');
  button('Search').click();
  check(status().includes('farther apart') && button('Build').hidden, 'short length produced a build');
  length.value = '150';
  length.dispatchEvent(new Event('input', { bubbles: true }));
  const radius = card.querySelector('[name=radius-mode]');
  radius.value = 'cruise';
  radius.dispatchEvent(new Event('input', { bubbles: true }));
  button('Search').click();
  await until(() => !button('Search').disabled);
  check(!button('Build').hidden, 'compiled street cruise not accepted: ' + status());
  button('Build').click();
  check(card.hidden && state() !== baseline && undoDepth() === initialDepth + 1 && engine.map.strokes.size === 1, 'build did not commit exactly one edit: ' + status());
  engine.undo();
  check(state() === baseline && undoDepth() === initialDepth, 'one native undo did not restore both roads');

  select();
  button('Search').click();
  await until(() => !button('Search').disabled);
  check(!button('Build').hidden, 'search before stale-map test failed: ' + status());
  draw(40, -250, 40, 250);
  check(button('Build').hidden && status().includes('changed'), 'changed network left a Build available');
  click(0, 0);
  click(80, 80);
  length.value = '150';
  radius.value = 'native';
  button('Search').click();
  await until(() => !button('Search').disabled);
  check(button('Build').hidden && status().includes('No sampled route'), 'intersection was offered for Build: ' + status());
  const blocked = status();
  engine.undo();
  click(0, 0);
  click(80, 80);
  length.value = '150';
  button('Search').click();
  await until(() => !button('Search').disabled);
  check(!button('Build').hidden, 'native preview failed after undoing the crossing: ' + status());
  engine.setCamera(35, 40, engine.camera.zoom * 1.15);
  check(!button('Build').hidden, 'camera move invalidated native preview');
  button('Build').click();
  check(card.hidden && engine.map.strokes.size === 1, 'second native build did not finish');
  const saved = JSON.stringify(engine.serialize().network);
  await testRuntime.uninstall(record.id);
  check(!engine.modActivePointerTool && !card.isConnected, 'uninstall left Path active');
  engine.enterTitle();
  engine.enterSandbox();
  check(JSON.stringify(engine.serialize().network) === saved, 'the built road did not survive native sandbox reload without the mod');
  return { quote, position, blocked, tests: 'activate, direction, cancel, preview, overlay paint, settings, cruise, build, undo, map invalidation, crossing refusal, camera movement, unload, native reload' };
}
