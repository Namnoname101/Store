import { SupplierType } from "../../lib/prisma";
import { ISupplierAdapter } from "./supplier-adapter.interface";
import { TaphoammoAdapter } from "./adapters/taphoammo.adapter";
import { TrumtheAdapter } from "./adapters/trumthe.adapter";
import { LocketAdapter } from "./adapters/locket.adapter";
import { HackTimAdapter } from "./adapters/hacktim.adapter";
import { TelegramBotAdapter } from "./adapters/telegram-bot.adapter";
import { GenzShopAdapter } from "./adapters/genzshop.adapter";
import { CanbosoAdapter } from "./adapters/canboso.adapter";
import { DbotAdapter } from "./adapters/dbot.adapter";
import { KhoMmoAdapter } from "./adapters/khommo.adapter";
import { XoaiNonAdapter } from "./adapters/xoainon.adapter";
import { CaidatLocketAdapter } from "./adapters/caidat-locket.adapter";
import { DShopApiAdapter } from "./adapters/dshop.adapter";

const adapterRegistry = new Map<string, ISupplierAdapter>();

function initDefaultAdapters(): void {
  adapterRegistry.clear();
  const taphoa = new TaphoammoAdapter();
  const trumthe = new TrumtheAdapter();
  const locket = new LocketAdapter();
  const hacktim = new HackTimAdapter("HackTim");
  const hacklike17 = new HackTimAdapter("Hacklike17");
  const telegramBot = new TelegramBotAdapter();
  const genzshop = new GenzShopAdapter();
  const canboso = new CanbosoAdapter();
  const dbot = new DbotAdapter();
  const khommo = new KhoMmoAdapter();
  const xoainon = new XoaiNonAdapter();
  const caidatLocket = new CaidatLocketAdapter();
  const dshop = new DShopApiAdapter();

  adapterRegistry.set(SupplierType.TAPHOAMMO, taphoa);
  adapterRegistry.set(SupplierType.TRUMTHE, trumthe);
  adapterRegistry.set(SupplierType.LOCKET_VN, locket);
  adapterRegistry.set(SupplierType.HACKTIM, hacktim);
  adapterRegistry.set(SupplierType.HACKLIKE17, hacklike17);
  adapterRegistry.set("HACKLIKE17_API", hacklike17);
  adapterRegistry.set(SupplierType.GENZSHOP, genzshop);
  adapterRegistry.set(SupplierType.CUSTOM_REST, taphoa);
  adapterRegistry.set(SupplierType.TELEGRAM_BOT, telegramBot);
  adapterRegistry.set(SupplierType.XOAINON_API, xoainon);
  adapterRegistry.set(SupplierType.CAIDAT_LOCKET_API, caidatLocket);
  adapterRegistry.set("CAIDAT_LOCKET", caidatLocket);
  adapterRegistry.set("CAIDAT", caidatLocket);

  // Nghiện Trick / Locket Reseller API v1
  adapterRegistry.set("NGHIENTRICK_API", locket);
  adapterRegistry.set("NGHIENTRICK", locket);

  // Shop Xoài Non Customer API v1
  adapterRegistry.set("XOAINON_API", xoainon);
  adapterRegistry.set("XOAINON", xoainon);

  // New REST API Suppliers
  adapterRegistry.set("CANBOSO_BUYER", canboso);
  adapterRegistry.set("DKEY", canboso);
  adapterRegistry.set("HXN", canboso);
  adapterRegistry.set("DBOT_API", dbot);
  adapterRegistry.set("CHODAUMOI", dbot);
  adapterRegistry.set("KHOMMO_API", khommo);
  adapterRegistry.set("KHOMMO", khommo);
  adapterRegistry.set(SupplierType.DSHOP_API, dshop);
  adapterRegistry.set("DSHOP", dshop);
}

initDefaultAdapters();

export function registerSupplierAdapter(
  type: string,
  adapter: ISupplierAdapter
): void {
  adapterRegistry.set(type.toUpperCase(), adapter);
}

export function getSupplierAdapter(type: string): ISupplierAdapter {
  const normalized = type?.toUpperCase();
  const adapter = adapterRegistry.get(normalized);
  if (!adapter) {
    throw new Error(`Unsupported supplier type: ${type}`);
  }
  return adapter;
}

export function resetAdapterRegistry(): void {
  initDefaultAdapters();
}
