/** Small events from the valley that the page answers with words. */
type Events = { cat: undefined; kamal: undefined; key: string; type: undefined; power: boolean; run: undefined; crash: undefined; leave: undefined }
type Listener<K extends keyof Events> = (value: Events[K]) => void

const listeners = new Map<keyof Events, Set<Listener<keyof Events>>>()

export const bus = {
	on<K extends keyof Events>(name: K, run: Listener<K>) {
		const set = listeners.get(name) ?? new Set()
		listeners.set(name, set)
		set.add(run as Listener<keyof Events>)
		return () => { set.delete(run as Listener<keyof Events>) }
	},
	emit<K extends keyof Events>(name: K, ...value: Events[K] extends undefined ? [] : [Events[K]]) {
		listeners.get(name)?.forEach(run => run(value[0] as Events[K]))
	},
}
