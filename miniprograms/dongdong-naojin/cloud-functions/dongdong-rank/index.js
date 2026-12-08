const { createHash } = require("node:crypto");
const cloud = require("wx-server-sdk");

cloud.init({ env: cloud.DYNAMIC_CURRENT_ENV });
const db = cloud.database({ throwOnNotFound: false });
const COLLECTION = "dongdongRankTotal";

function storedTotal(record) {
    const total = record === null ? 0 : record.total;
    if (!Number.isSafeInteger(total) || total < 0) {
        throw new Error("Invalid stored total");
    }
    return total;
}

exports.main = async (event) => {
    const { OPENID } = cloud.getWXContext();
    if (!OPENID) throw new Error("Missing WeChat identity");

    if (event?.action === "read-total") {
        const { data } = await db.collection(COLLECTION).doc(OPENID).get();
        return { total: storedTotal(data) };
    }

    const { delta, batchId } = event ?? {};
    if (!Number.isSafeInteger(delta) || delta <= 0) {
        throw new Error("Invalid score delta");
    }
    if (typeof batchId !== "string" || !/^[a-z0-9-]{16,80}$/.test(batchId)) {
        throw new Error("Invalid score batch ID");
    }

    const receiptId =
        "batch-" +
        createHash("sha256")
            .update(JSON.stringify([OPENID, batchId]))
            .digest("hex")
            .slice(0, 26);
    return db.runTransaction(async (transaction) => {
        const collection = transaction.collection(COLLECTION);
        const scoreDoc = collection.doc(OPENID);
        const receiptDoc = collection.doc(receiptId);
        const { data: receipt } = await receiptDoc.get();
        const { data: record } = await scoreDoc.get();
        const previous = storedTotal(record);
        if (receipt !== null) {
            if (receipt.delta !== delta || record === null) {
                throw new Error("Invalid score batch replay");
            }
            return { total: previous };
        }

        const total = previous + delta;
        if (!Number.isSafeInteger(total)) throw new Error("Score overflow");
        const data = { total, updatedAt: Date.now() };
        if (record === null) await scoreDoc.set({ data });
        else await scoreDoc.update({ data });
        await receiptDoc.set({ data: { delta } });
        return { total };
    });
};
