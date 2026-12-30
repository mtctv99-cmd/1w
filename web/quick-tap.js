export class QuickTap {
    contact;
    start(pointer, x, y, owner, viewport, time) {
        if (this.contact && !this.contact.released)
            return false;
        this.contact = { pointer, x, y, owner, viewport, time, moved: false, released: false };
        return true;
    }
    move(pointer, x, y) {
        const c = this.contact;
        if (c?.pointer === pointer && Math.hypot(x - c.x, y - c.y) > 8)
            c.moved = true;
    }
    release(pointer, x, y) {
        if (this.contact?.pointer !== pointer)
            return;
        this.move(pointer, x, y);
        this.contact.released = true;
    }
    cancel(pointer) {
        if (pointer === undefined || this.contact?.pointer === pointer)
            this.contact = undefined;
    }
    commit(pointer, owner, viewport, time) {
        const c = this.contact;
        this.contact = undefined;
        return !!c && c.released && !c.moved && (pointer === undefined || pointer === c.pointer) &&
            c.owner === owner && c.viewport === viewport && time - c.time <= 550;
    }
}
