import { $ } from './dom';
import { PEAKS } from './peaks';
import { cfg, loadConfig } from './config';
import { dataNewer, migrate } from './storage';
import { S, dur } from './state';
import { initScene, setPeak } from './scene';
import { loadLog, renderLog, initLog } from './studylog';
import { loadMeta } from './meta';
import { checkAch, initAchievements } from './achievements';
import { loadTodos, renderTodos, initTodos } from './todos';
import { renderPeaks, initPeakUI, unlocked } from './peakui';
import { buildBar, render } from './render';
import { initNotify } from './notify';
import { initTimer, restoreTimer } from './timer';
import { initTopics } from './topics';
import { initControls } from './controls';
import { initBackup, status } from './backup';
import { toast } from './toast';

/** Wires everything together. The page markup (index.html) must already be in the document. */
export function init(): void {
  // 1. data: migrate old formats first, then load every store
  migrate();
  loadConfig();
  loadLog();
  loadMeta();
  loadTodos();
  S.remaining = dur('focus');

  // 2. scene and panels
  initScene();
  initAchievements();
  initLog();
  initTodos();
  initPeakUI();
  initNotify();
  initTimer();
  initTopics();
  initControls();
  initBackup();

  // 3. first paint
  if (innerHeight < 800) $<HTMLDetailsElement>('study').open = false; // keep short screens uncluttered
  setPeak(PEAKS.some((p, i) => p.id === cfg.peak && unlocked(i)) ? cfg.peak : 'matterhorn');
  renderPeaks();
  checkAch(true);
  if (innerWidth < 700 || innerHeight < 800) $<HTMLDetailsElement>('ach').open = false;
  if (innerWidth < 700) {
    $<HTMLDetailsElement>('todo').open = false;
    $<HTMLDetailsElement>('study').open = false;
  }
  buildBar();
  renderTodos();
  restoreTimer();
  render();
  renderLog();
  status();
  if (dataNewer)
    toast('These saved data come from a newer version of the app. Saving is turned off so nothing gets damaged.', true);
}
