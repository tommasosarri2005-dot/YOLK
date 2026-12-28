/** Le cose da preparare: spesa, scongelamento, uova, spuntino. */
import { ICONS } from '../data/icons.js';
import { isPrepared, tasksOf, togglePrepared } from '../domain/kitchen.js';
import { checkHtml } from '../ui/check.js';
import { onClick } from '../ui/dom.js';
import { render } from '../ui/router.js';
import { escapeHtml } from '../utils/text.js';

export function tasksHtml(date, title = 'Da preparare') {
  const tasks = tasksOf(date);
  if (!tasks.length) return '';
  const rows = tasks.map((task) => {
    const isDone = isPrepared(date, task);
    return `
      <div class="row task-row ${isDone ? 'is-done' : ''}">
        ${checkHtml(isDone, `data-check-task="${task.id}" data-date="${date}"`, escapeHtml(task.title))}
        <button class="row-body" ${task.week ? `data-open-week-list="${task.week}"` : `data-check-task="${task.id}" data-date="${date}"`}>
          <span class="row-text"><b>${escapeHtml(task.title)}</b><span>${escapeHtml(task.detail)}</span></span>
          ${ICONS[task.icon]}
        </button>
      </div>`;
  });
  return `<div class="section-title">${title}</div><div class="card list">${rows.join('')}</div>`;
}

export function bindTasks(openList) {
  onClick('[data-check-task]', ({ dataset }) => {
    togglePrepared(dataset.date, dataset.checkTask);
    render();
  });
  onClick('[data-open-week-list]', ({ dataset }) => openList(dataset.openWeekList));
}
