export class Queue {
  constructor({ jobs, queue, cooldown }) {
    this.max = jobs
    this.room = queue
    this.wait = cooldown * 1000

    this.running = 0
    this.list = []
    this.busy = new Set()
    this.last = new Map()
  }


  refuse(user) {
    if (this.busy.has(user)) return 'you already have one running'

    const left = (this.last.get(user) ?? 0) + this.wait - Date.now()
    if (left > 0) return `wait ${Math.ceil(left / 1000)}s`

    if (this.running >= this.max && this.list.length >= this.room) return 'the queue is full, try again soon'
    return null
  }


  add(user, work) {
    const no = this.refuse(user)
    if (no) throw new Error(no)

    this.busy.add(user)
    const stop = new AbortController()

    const result = new Promise((done, fail) => {
      this.list.push({ user, work, stop, done, fail })
    })

    this.next()
    return { result, cancel: () => stop.abort() }
  }


  async next() {
    if (this.running >= this.max || !this.list.length) return

    const job = this.list.shift()
    this.running++

    try {
      if (job.stop.signal.aborted) throw new Error('cancelled')
      job.done(await job.work(job.stop.signal))
    } catch (err) {
      job.fail(err)
    } finally {
      this.running--
      this.busy.delete(job.user)
      this.last.set(job.user, Date.now())
      setTimeout(() => this.busy.has(job.user) || this.last.delete(job.user), this.wait).unref()

      this.next()
    }
  }
}
