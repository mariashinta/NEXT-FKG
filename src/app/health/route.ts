import { createHealthHandler, createLiveHealthProbes } from "@/modules/system-operations";

export const dynamic = "force-dynamic";

const handler = createHealthHandler(createLiveHealthProbes());

export const GET = handler;
