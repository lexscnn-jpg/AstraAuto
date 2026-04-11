export class TaskTerminatedError extends Error {
  taskId: string

  constructor(taskId: string, message = 'Task terminated') {
    super(message)
    this.name = 'TaskTerminatedError'
    this.taskId = taskId
  }
}

export class TaskPausedError extends Error {
  taskId: string

  constructor(taskId: string, message = 'Task paused') {
    super(message)
    this.name = 'TaskPausedError'
    this.taskId = taskId
  }
}
