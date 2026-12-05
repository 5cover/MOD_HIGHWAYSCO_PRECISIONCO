export async function campaign(record) {
  const { aY: getEngine, aA: levels } = await import('/assets/runtime-BHyCMfYu.js');
  const { testRuntime } = await import('/assets/App-BmOPtlLX.js');
  const engine = getEngine();
  const game = document.createElement('div');
  game.style.cssText = 'position:fixed;inset:0;';
  document.body.append(game);
  const check = (condition, message) => { if (!condition) throw new Error(message); };
  check(await engine.init(game), 'engine not initialized');
  testRuntime.attachEngine(engine);
  await testRuntime.initFromStorage();
  const store = globalThis.HighwaysModAPI.internals.useGameStore;
  const draw = (x, y, bx, by, cls) => {
    const dir = Math.atan2(by - y, bx - x);
    check(engine.commitEdit({
      kind: 'draw',
      cls,
      points: [{ x, y, z: 0, dir }, { x: bx, y: by, z: 0, dir }],
      sections: [{ fwd: 1, back: 0 }],
    }), 'fixture road refused');
  };
  engine.enterSandbox();
  engine.clearAll();
  draw(-100, 0, 0, 0, 'highway');
  draw(80, 80, 80, 180, 'avenue');
  const fixture = structuredClone(engine.map);
  const level = levels.find(level => level.tools.roads.includes('street-1-one'));
  engine.openLevel({ ...level, id: 'precision-fixture', tools: { ...level.tools, roads: ['street-1-one', 'avenue-1-one', 'highway-1'] }, handmade: true, plot: { x: -300, y: -300, w: 600, h: 600 }, waters: [], buildings: [], constraints: [], build: () => structuredClone(fixture) }, 'levels');
  engine.setRoad('street-1-one');
  check(store.getState().screen === 'campaign' && engine.campaign.allowsTool('road'), 'campaign scenario did not load');
  await testRuntime.installRecord(record);
  check(testRuntime.active.has(record.id), 'mod activation failed: ' + testRuntime.errors.get(record.id));
  const host = document.createElement('div');
  document.body.append(host);
  testRuntime.hudWidgets.find(widget => widget.modId === record.id).render(host);
  const card = host.querySelector('section');
  const button = name => [...card.querySelectorAll('button')].find(button => button.textContent === name);
  const status = () => card.querySelector('[role=status]').textContent;
  const state = () => JSON.stringify(engine.groundShot());
  const activate = () => window.dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyP', key: 'p', bubbles: true, cancelable: true }));
  const click = (x, y) => engine.dispatchTool('down', x, y, false);
  const select = (x = 80, y = 80) => {
    check(!card.hidden, 'Path did not activate');
    click(0, 0);
    check(status().startsWith('Click the end traffic enters'), 'source not captured: ' + status());
    click(x, y);
    check(!button('Search').hidden, 'destination not captured: ' + status());
  };
  const search = async () => {
    button('Search').click();
    for (let i = 0; i < 320; i++) {
      if (!button('Search').disabled) return;
      await new Promise(resolve => setTimeout(resolve, 50));
    }
    throw new Error('Search timed out: ' + status());
  };
  const accept = async () => {
    await search();
    check(!button('Build').hidden, 'Path was not accepted: ' + status());
  };

  const baseline = state();
  const before = engine.campaign.cost;
  activate();
  select();
  await accept();
  check(state() === baseline && engine.campaign.cost === before, 'preview mutated campaign map or cost');
  const summary = card.querySelector('.precision-result').textContent;
  const quote = Number(summary.match(/Cost: (\d+)/)?.[1]);
  check(quote > 0, 'missing campaign quote: ' + summary);
  const originalPlot = engine.campaign.level.plot;
  engine.campaign.level.plot = { x: -10, y: -10, w: 20, h: 20 };
  button('Build').click();
  check(button('Build').hidden && state() === baseline && engine.campaign.cost === before, 'native boundary changed but Build was not refused');
  check(/outside|boundary/i.test(status()), 'native boundary refusal missing: ' + status());
  const refused = status();
  engine.campaign.level.plot = originalPlot;
  await accept();
  button('Build').click();
  check(card.hidden && engine.campaign.cost - before === quote, 'native campaign quote and committed cost differed: ' + status());
  check([...engine.map.strokes.values()].map(s => s.cls).join(',') === 'highway,avenue,street', 'selected street did not join the two original classes');
  check(engine.rt.links.filter(l => l.kind === 'conn' && l.succ.length === 1).length === 2, 'missing directed campaign connectors');
  engine.undo();
  check(state() === baseline && engine.campaign.cost === before, 'native undo did not restore campaign map and cost');

  activate();
  select();
  await accept();
  engine.campaign.phase = 'peak';
  engine.campaign.refresh();
  check(card.hidden && button('Build').hidden, 'campaign phase change left a build available');
  activate();
  check(card.hidden, 'Path activated when the native road tool was unavailable');
  const campaign = { quote, refused, mixed: 'highway -> selected street -> avenue', undo: true, phaseGuard: true };

  engine.enterSandbox();
  engine.clearAll();
  draw(-100, 0, 0, 0, 'avenue');
  draw(100, 0, 200, 0, 'street');
  engine.setRoad('avenue-1-one');
  activate();
  select(100, 0);
  await accept();
  const radius = card.querySelector('[name=radius-mode]');
  radius.value = 'cruise';
  radius.dispatchEvent(new Event('input', { bubbles: true }));
  await search();
  check(button('Build').hidden && /compiled lane|cruise/i.test(status()), 'cruise ignored slow street transition: ' + status());
  radius.value = 'native';
  radius.dispatchEvent(new Event('input', { bubbles: true }));
  await accept();
  button('Build').click();
  check(card.hidden && engine.map.strokes.size === 2 && engine.map.joins.length === 1, 'one-merge mixed connection did not build: ' + status());
  return { campaign, sandbox: 'same-class merge into avenue plus directed transition to street; class cruise did not ignore transition cap' };
}
