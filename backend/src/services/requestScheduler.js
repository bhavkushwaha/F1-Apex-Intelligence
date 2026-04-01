const queue = [];
const MIN_REQUEST_SPACING_MS = 375;

let running = false;
let nextAvailableAt = 0;

const wait = (ms) =>
  new Promise((resolve) => {
    setTimeout(resolve, ms);
  });

const runQueue = async () => {
  if (running) return;
  running = true;

  while (queue.length) {
    const now = Date.now();
    const delay = Math.max(0, nextAvailableAt - now);
    if (delay > 0) {
      await wait(delay);
    }

    const item = queue.shift();
    nextAvailableAt = Date.now() + MIN_REQUEST_SPACING_MS;

    try {
      const result = await item.task();
      item.resolve(result);
    } catch (error) {
      item.reject(error);
    }
  }

  running = false;
};

export const scheduleRequest = (task) =>
  new Promise((resolve, reject) => {
    queue.push({ task, resolve, reject });
    void runQueue();
  });
