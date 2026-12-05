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
  const draw = (x, y, bx, by, cls = 'street', fwd = 1, back = 0) => {
    const dir = Math.atan2(by - y, bx - x);
    check(engine.commitEdit({
      kind: 'draw',
      cls,
      points: [{ x, y, z: 0, dir }, { x: bx, y: by, z: 0, dir }],
      sections: [{ fwd, back }],
    }), 'fixture road refused');
  };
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
    check(status().startsWith('Traffic enters'), 'reversed direction was accepted: ' + status());
    click(0, 0);
    check(status().startsWith('Click the end traffic enters'), 'source not captured: ' + status());
    click(80, 80);
    check(!button('Search').hidden, 'destination not captured: ' + status());
  };

  const port = (x, y, flow, lane = 0) => {
    const center = engine.connectTool.snapped(x, y);
    for (const point of [...(center.portCands ?? []), center]) {
      const snap = engine.connectTool.snapped(point.x, point.y);
      if (snap.anchor.join?.on.lane === lane && engine.connectTool.endsAt(snap).some(end => end.flow === flow)) return snap;
    }
    throw new Error('Missing fixture port: ' + JSON.stringify({ x, y, flow, lane, center }));
  };
  const connect = async (label, start, end) => {
    const before = state();
    const depth = undoDepth();
    activate();
    engine.dispatchTool('move', start.x, start.y, false);
    if (start.portCands?.length) {
      const hints = document.createElement('canvas');
      hints.width = window.innerWidth;
      hints.height = window.innerHeight;
      const ctx = hints.getContext('2d');
      testRuntime.overlayLayers.find(layer => layer.modId === record.id).draw({ ctx, worldToScreen: (x, y, z) => engine.worldToScreen(x, y, z) });
      const screen = engine.worldToScreen(start.x, start.y, start.z);
      const pixel = ctx.getImageData(Math.round(screen.x), Math.round(screen.y), 1, 1).data;
      check(pixel.every(channel => channel === 255), label + ': wrong port highlighted');
    }
    click(start.x, start.y);
    check(status().startsWith('Click the end traffic enters'), label + ': source rejected: ' + status());
    click(start.x, start.y);
    check(button('Search').hidden && status().startsWith('Traffic leaves'), label + ': identical port accepted');
    click(end.x, end.y);
    check(!button('Search').hidden, label + ': destination rejected: ' + status());
    button('Search').click();
    await until(() => !button('Search').disabled);
    check(!button('Build').hidden, label + ': ' + status());
    check(state() === before && undoDepth() === depth, label + ': selection or Search mutated history');
    button('Build').click();
    check(card.hidden && undoDepth() === depth + 1, label + ': Build failed: ' + status());
    for (const [at, selected] of [['start', start], ['end', end]]) {
      const token = selected.anchor.join;
      if (!engine.reads.get(token.onto) || !selected.portCands?.length) continue;
      const join = engine.map.joins.find(join => join.end === at && join.onto === token.onto && join.on.end === token.on.end && join.on.lane === token.on.lane);
      check(join, label + ': built join missed selected lane ' + token.on.lane);
      const dir = (at === 'start') === (token.on.end === 'end') ? 1 : -1;
      const hostLane = engine.rt.links.find(link => link.dir === dir && link.laneIndex === token.on.lane && engine.rt.road.lanePieces.get(link.id)?.some(piece => piece.host === token.onto));
      const pathLane = engine.rt.links.find(link => engine.rt.road.lanePieces.get(link.id)?.some(piece => piece.host === join.stroke));
      const [from, to] = at === 'start' ? [hostLane, pathLane] : [pathLane, hostLane];
      check(from && to && from.succ.some(id => engine.rt.links[id].succ.includes(to.id)), label + ': no compiled movement through selected lane');
    }
    engine.undo();
    check(state() === before && undoDepth() === depth, label + ': Undo did not restore the network');
  };
  draw(-100, 0, 0, 0, 'avenue', 2, 2);
  draw(80, 80, 80, 180, 'avenue', 2, 2);
  await connect('direct multi-lane connection', port(0, 0, 'out', 1), port(80, 80, 'in', 1));
  await connect('same-end return', port(0, 0, 'out', 1), port(0, 0, 'in', 1));
  const stubAnchor = port(0, 0, 'out', 1);
  check(engine.commitEdit({ kind: 'draw', cls: 'street', sections: [{ fwd: 1, back: 0 }], start: { ...stubAnchor.anchor.join, dir: 0 }, points: [{ x: 40, y: stubAnchor.y, z: 0, dir: 0 }] }), 'fixture stub refused');
  await connect('attached stub', port(40, stubAnchor.y, 'out'), port(80, 80, 'in', 1));
  engine.clearAll();
  draw(-100, 0, 0, 0, 'avenue', 2, 2);
  draw(80, 80, 80, 180);
  const joined = port(0, 0, 'out', 1);
  check(engine.commitEdit({ kind: 'draw', cls: 'street', sections: [{ fwd: 1, back: 0 }], start: { ...joined.anchor.join, dir: 0 }, points: [{ x: 40, y: joined.y, z: 0, dir: 0 }] }), 'joined approach refused');
  await connect('merge approach with existing join', port(40, joined.y, 'out'), port(80, 80, 'in'));
  engine.clearAll();
  draw(-100, 0, 0, 0, 'street', 1, 1);
  await connect('two-way street return', port(0, 0, 'out'), port(0, 0, 'in'));
  engine.clearAll();
  draw(-100, 0, 0, 0);
  await connect('opposite ends of one stroke', port(0, 0, 'out'), port(-100, 0, 'in'));
  draw(80, 80, 80, 180);
  draw(-60, -80, -60, 80);
  await connect('junction elsewhere on host', port(0, 0, 'out'), port(80, 80, 'in'));
  engine.undo();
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
  const details = card.querySelector('.precision-diagnostics');
  const parameters = details.querySelector('textarea');
  const report = JSON.parse(parameters.value);
  check(!details.hidden && parameters.readOnly, 'solution parameters are not available for copying');
  check(report.format === 'precision-and-co-search-v1' && report.start.x === 0 && report.start.y === 0 && report.end.x === 80 && report.end.y === 80, 'solution parameters have incorrect endpoints');
  check(report.solverOptions.radius === 4 && report.solverOptions.approach === 90 && report.solverOptions.bounds === null && report.road.cls === 'street', 'solution parameters have incorrect settings');
  check(report.evaluated > 0 && report.shortlist.some(item => item.verdict === 'accepted' && item.route.family === report.selected.family), 'solution parameters lack the accepted candidate');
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
  check(details.hidden && parameters.value === '', 'stale solution parameters remained visible');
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
  check(!button('Build').hidden, 'intersection was not offered for Build: ' + status());
  const blocked = status();
  const crossingState = state();
  const crossingDepth = undoDepth();
  button('Build').click();
  check(card.hidden && undoDepth() === crossingDepth + 1, 'crossing did not build');
  engine.undo();
  check(state() === crossingState && undoDepth() === crossingDepth, 'crossing undo did not restore the map');
  engine.undo();
  draw(40, -250, 40, 250, 'rail', 1, 1);
  const railState = state();
  const railDepth = undoDepth();
  const railCrossings = engine.rt.crossings.length;
  activate();
  click(0, 0);
  click(80, 80);
  length.value = '150';
  button('Search').click();
  await until(() => !button('Search').disabled);
  check(!button('Build').hidden, 'rail crossing was not offered for Build: ' + status());
  button('Build').click();
  check(card.hidden && undoDepth() === railDepth + 1, 'rail crossing did not build');
  check(engine.rt.crossings.length > railCrossings, 'rail crossing was not compiled');
  engine.undo();
  check(state() === railState && undoDepth() === railDepth, 'rail crossing undo did not restore the map');
  activate();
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
  return { quote, position, blocked, tests: 'native lane highlight, multi-lane joins, same-end returns, opposite-end loop, attached stub, existing junction, road and rail crossings, direction, cancel, preview, settings, cruise, build, undo, map invalidation, camera movement, unload, native reload' };
}
