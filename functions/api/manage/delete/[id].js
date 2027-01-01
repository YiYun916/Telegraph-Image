import { jsonResponse } from "../../../utils/http.js";
import { LIST_TYPE, LABEL, createDefaultMetadata, getMetadata, putMetadata } from "../../../utils/metadata.js";

export async function onRequest(context) {
    const { env, params } = context;

    const metadata = await getMetadata(env, params.id);

    // Keep the KV record as a tombstone instead of deleting it: /file/[id] can
    // then tell a deleted file apart from a legacy/unknown id and show the
    // friendly "file unavailable" page. Admin list filters Deleted records out.
    const tombstone = metadata
        ? {
            ...metadata,
            ListType: LIST_TYPE.NONE,
            Label: LABEL.NONE,
            Deleted: true,
            DeletedAt: Date.now(),
        }
        : createDefaultMetadata(params.id, {
            Deleted: true,
            DeletedAt: Date.now(),
        });

    await putMetadata(env, params.id, tombstone);

    // Keep any short-link mapping so /file/[shortId] resolves to the tombstone
    // and shows the same unavailable page.

    return jsonResponse(params.id);
}
