import { resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { createServer, type RequestListener, type Server } from "node:http";

const apiPrefix = /^\/api(?=\/|\?|$)/;

export const createSiteServer = async (sitePath: string): Promise<(handleApi: RequestListener) => Server> => {
    const { listener: handleSite }: { listener: RequestListener } = await import(pathToFileURL(resolve(sitePath)).href);

    return (handleApi) =>
        createServer((request, response) => {
            if (!apiPrefix.test(request.url!)) {
                handleSite(request, response);
                return;
            }

            const url: string = request.url!.replace(apiPrefix, "");
            request.url = url.startsWith("/") ? url : `/${url}`;
            handleApi(request, response);
        });
};
