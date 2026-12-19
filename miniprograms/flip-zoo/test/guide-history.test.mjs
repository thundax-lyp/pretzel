import assert from "node:assert/strict";
import { test } from "node:test";
import { offerGameGuide } from "../assets/scripts/home/guide-history.ts";

function fixture() {
    const data = new Map();
    const storage = {
        getItem: (key) => data.get(key) ?? null,
        setItem: (key, value) => data.set(key, value),
    };
    return (version) => {
        let dismiss;
        offerGameGuide(storage, version, (done) => {
            dismiss = done;
        });
        return dismiss;
    };
}

test("each version is acknowledged only when the guide closes", () => {
    const launch = fixture();
    assert.equal(typeof launch("0.1.37"), "function");
    launch("0.1.37")();
    assert.equal(launch("0.1.37"), undefined);
    launch("0.1.38")();
    assert.equal(launch("0.1.38"), undefined);
});

test("unversioned previews keep a separate acknowledgment", () => {
    const launch = fixture();
    launch("1.0.0")();
    launch(undefined)();
    assert.equal(launch(undefined), undefined);
    assert.equal(launch("1.0.0"), undefined);
});

test("storage failures still allow opening and closing the guide", () => {
    const fail = () => {
        throw new Error("unavailable");
    };
    let opened = false;
    offerGameGuide({ getItem: fail, setItem: fail }, "1.0.0", (dismiss) => {
        opened = true;
        assert.doesNotThrow(dismiss);
    });
    assert.ok(opened);
});
