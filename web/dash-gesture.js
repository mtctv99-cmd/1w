const same = (a, b) => a.kind === b.kind && (a.kind !== "pointer" || b.kind === "pointer" && a.id === b.id);
export class DashGesture {
    serial = 0;
    active = null;
    start(source, space, direction, joystickPointer) {
        if (this.active || source.kind === "pointer" && source.id === joystickPointer)
            return null;
        const contact = { serial: ++this.serial, source, space, direction, phase: "held", accepted: false };
        this.active = contact;
        return contact;
    }
    accept(contact) {
        if (this.active !== contact)
            return false;
        contact.accepted = true;
        return true;
    }
    release(source, space) {
        const a = this.active;
        if (!a || a.phase !== "held" || !same(a.source, source) || a.space !== space)
            return null;
        a.phase = "released";
        return a;
    }
    // Enhanced mobility sends begin and release through the command queue.
    // Detach the physical contact immediately on up, even before the queued
    // begin acknowledgement, so a rapid next press is never swallowed by RTT.
    detachReleased(contact) {
        if (this.active !== contact || contact.phase !== "released")
            return false;
        this.active = null;
        return true;
    }
    finish(contact) {
        if (this.active !== contact || contact.phase !== "released" || !contact.accepted)
            return false;
        this.active = null;
        return true;
    }
    cancel(source) {
        const a = this.active;
        if (!a || source && !same(a.source, source))
            return null;
        this.active = null;
        return a;
    }
}
