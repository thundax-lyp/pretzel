// 历史榜服务端累计：客户端重新打开时上传本地未同步增量，这里原子累加并返回总分。
const cloud = require("wx-server-sdk");

cloud.init({ env: cloud.DYNAMIC_CURRENT_ENV });
const db = cloud.database();
const _ = db.command;
const COLLECTION = "dongdongRankTotal";

exports.main = async (event) => {
    const { OPENID } = cloud.getWXContext();
    if (!OPENID) throw new Error("Missing WeChat identity");

    const delta = Number(event?.delta);
    if (!Number.isSafeInteger(delta) || delta <= 0) {
        throw new Error("Invalid score delta");
    }

    const doc = db.collection(COLLECTION).doc(OPENID);
    try {
        await doc.update({
            data: { total: _.inc(delta), updatedAt: Date.now() },
        });
    } catch {
        // 首次上报时文档不存在，直接建立累计记录。
        await doc.set({ data: { total: delta, updatedAt: Date.now() } });
    }

    const { data } = await doc.get();
    const total = Number(data?.total);
    if (!Number.isSafeInteger(total) || total < 0) {
        throw new Error("Invalid stored total");
    }
    return { total };
};
