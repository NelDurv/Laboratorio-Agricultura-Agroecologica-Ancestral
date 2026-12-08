type Task<T> = {
  execute: (signal: AbortSignal) => T | Promise<T>;
  resolve: (val: T) => void;
  reject: (err: unknown) => void;
};

function cancellationError(reason?: unknown): DOMException {
  return reason instanceof DOMException
    ? reason
    : new DOMException('Cancelled', 'AbortError');
}

/**
 * Cola serie con cancelación real: `cancelPending()` aborta la tarea en curso
 * (que recibe la señal) y rechaza las pendientes. Así una respuesta lenta deja
 * de bloquear las siguientes y no se mezclan resultados de consultas viejas.
 */
export class MessageQueue {
  private queue: Task<unknown>[] = [];
  private processing = false;
  private currentAbort: AbortController | null = null;

  enqueue<T>(execute: (signal: AbortSignal) => T | Promise<T>): Promise<T> {
    return new Promise<T>((resolve, reject) => {
      this.queue.push({ execute, resolve, reject } as Task<unknown>);
      if (!this.processing) void this.processNext();
    });
  }

  cancelPending(): void {
    const error = cancellationError();
    this.currentAbort?.abort(error);
    while (this.queue.length > 0) {
      const task = this.queue.shift()!;
      task.reject(error);
    }
  }

  get isProcessing(): boolean {
    return this.processing;
  }

  private async processNext(): Promise<void> {
    if (this.queue.length === 0) {
      this.processing = false;
      return;
    }
    this.processing = true;
    const controller = new AbortController();
    this.currentAbort = controller;

    const task = this.queue.shift()!;
    const onAbort = () => task.reject(controller.signal.reason);
    controller.signal.addEventListener('abort', onAbort, { once: true });

    try {
      const result = await task.execute(controller.signal);
      if (!controller.signal.aborted) task.resolve(result);
    } catch (err) {
      task.reject(err);
    } finally {
      controller.signal.removeEventListener('abort', onAbort);
      if (this.currentAbort === controller) this.currentAbort = null;
      void this.processNext();
    }
  }
}

export const messageQueue = new MessageQueue();
