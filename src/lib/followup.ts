import { buttonHint, interpolate } from "@/lib/copy";
import { PURCHASE_THANKS_BODY } from "@/lib/defaults";
import { sendLeadWhatsApp } from "@/lib/botspace";
import { processDueFestiveOffers } from "@/lib/festive-send";
import { computeFollowupAt } from "@/lib/schedule";
import {
  activeSequence,
  appendMessage,
  touchLead,
  withStore,
} from "@/lib/store";
import { isOpenSessionWindow, explainWhatsAppError } from "@/lib/whatsapp-errors";
import type { ParsedDelivery } from "@/lib/inbound";
import type { Lead, SequenceStep, Settings, StoreData } from "@/lib/types";

function nextEnabledStep(steps: SequenceStep[], fromIndex: number) {
  return steps.findIndex((step, index) => index >= fromIndex && step.enabled);
}

function scheduleStep(
  lead: Lead,
  settings: Settings,
  step: SequenceStep,
  from: Date,
  options: { respectWindow?: boolean } = {},
) {
  const immediate = step.delayMinutes <= 0 && !step.sendAtTime;
  lead.nextFollowupAt = computeFollowupAt({
    from,
    delayMinutes: step.delayMinutes,
    sendAtTime: step.sendAtTime,
    windowStart: settings.followupWindowStart || "09:30",
    windowEnd: settings.followupWindowEnd || "20:00",
    respectWindow: options.respectWindow ?? !immediate,
  }).toISOString();
}

const REPEAT_UNTIL_PURCHASE_MINUTES = 1440;

function keepFollowing(lead: Lead) {
  lead.autoFollowup = true;
  if (lead.status === "purchased" || lead.status === "paused") return;
  lead.status = lead.stage === "booking" ? "booked" : "following";
}

function scheduleAfterSend(lead: Lead, store: StoreData, justSentIndex: number) {
  const steps = activeSequence(store, lead.stage === "sold" ? "inquiry" : lead.stage);
  let upcoming = nextEnabledStep(steps, justSentIndex + 1);
  let looping = false;
  if (upcoming === -1) {
    upcoming = nextEnabledStep(steps, 0);
    looping = true;
  }
  keepFollowing(lead);
  if (upcoming === -1) {
    lead.nextStepIndex = 0;
    lead.nextFollowupAt = computeFollowupAt({
      from: new Date(),
      delayMinutes: REPEAT_UNTIL_PURCHASE_MINUTES,
      sendAtTime: null,
      windowStart: store.settings.followupWindowStart || "09:30",
      windowEnd: store.settings.followupWindowEnd || "20:00",
      respectWindow: true,
    }).toISOString();
    return;
  }
  lead.nextStepIndex = upcoming;
  const step = steps[upcoming];
  if (looping && step.delayMinutes <= 0 && !step.sendAtTime) {
    lead.nextFollowupAt = computeFollowupAt({
      from: new Date(),
      delayMinutes: REPEAT_UNTIL_PURCHASE_MINUTES,
      sendAtTime: null,
      windowStart: store.settings.followupWindowStart || "09:30",
      windowEnd: store.settings.followupWindowEnd || "20:00",
      respectWindow: true,
    }).toISOString();
    return;
  }
  scheduleStep(lead, store.settings, step, new Date(), {
    respectWindow: true,
  });
}

async function deliverStep(
  store: StoreData,
  lead: Lead,
  step: SequenceStep,
  options: { forceTemplate?: boolean } = {},
) {
  const settings = store.settings;
  const templateId =
    step.templateId ||
    (step.button === "purchase"
      ? settings.bookingTemplateId
      : settings.inquiryTemplateId);
  const body = interpolate(step.body, lead, settings) + buttonHint(step);

  const result = await sendLeadWhatsApp(settings, {
    name: lead.name,
    phone: lead.phone,
    model: lead.model,
    text: body,
    templateId,
    preferTemplate: options.forceTemplate ?? true,
    sessionWindowOpen: isOpenSessionWindow(lead.lastInboundAt),
  });

  appendMessage(store, {
    leadId: lead.id,
    direction: "out",
    channel: "whatsapp",
    kind: templateId ? "template" : "session",
    body,
    templateId,
    botspaceMessageId: result.messageId,
    status: result.ok ? (result.simulated ? "simulated" : "sent") : "failed",
    error: result.error,
  });

  if (result.ok) {
    lead.lastOutboundAt = new Date().toISOString();
    lead.lastError = null;
    if (result.conversationId) lead.conversationId = result.conversationId;
    if (result.contactId) lead.contactId = result.contactId;
    if (lead.status === "failed") {
      lead.status = lead.stage === "booking" ? "booked" : "following";
    }
  } else {
    lead.lastError = result.error ?? "WhatsApp send failed";
    lead.status = "failed";
  }

  touchLead(lead);
  return result;
}

export async function haltAllSending() {
  return withStore((store) => {
    store.settings.liveWhatsApp = false;
    let paused = 0;
    for (const lead of store.leads) {
      if (lead.status === "purchased") continue;
      const wasActive = lead.autoFollowup || lead.status !== "paused";
      lead.status = "paused";
      lead.autoFollowup = false;
      lead.nextFollowupAt = null;
      touchLead(lead);
      if (wasActive) paused += 1;
    }
    return { paused, liveWhatsApp: false as const };
  });
}

export async function setLiveWhatsApp(live: boolean) {
  return withStore((store) => {
    store.settings.liveWhatsApp = live;
    return store.settings;
  });
}

export async function resumeAllFollowups() {
  return withStore((store) => {
    let resumed = 0;
    for (const lead of store.leads) {
      if (lead.status === "purchased") continue;
      if (lead.status !== "paused" && lead.autoFollowup) continue;
      lead.autoFollowup = true;
      lead.status = lead.stage === "booking" ? "booked" : "following";
      const steps = activeSequence(store, lead.stage);
      const step = steps[lead.nextStepIndex] ?? steps[0];
      if (step) {
        lead.nextStepIndex = steps[lead.nextStepIndex] ? lead.nextStepIndex : 0;
        scheduleStep(lead, store.settings, step, new Date());
      } else {
        lead.nextFollowupAt = new Date().toISOString();
      }
      touchLead(lead);
      resumed += 1;
    }
    return { resumed };
  });
}

export async function processDueFollowups(limit = 20) {
  const live = await withStore((store) => store.settings.liveWhatsApp);
  if (!live) return { processed: 0, sent: 0, failed: 0 };

  const dueIds = await withStore((store) => {
    const now = Date.now();
    return store.leads
      .filter(
        (lead) =>
          lead.autoFollowup &&
          lead.nextFollowupAt &&
          new Date(lead.nextFollowupAt).getTime() <= now &&
          lead.status !== "purchased" &&
          lead.status !== "paused",
      )
      .slice(0, limit)
      .map((lead) => lead.id);
  });

  let sent = 0;
  let failed = 0;

  for (const leadId of dueIds) {
    const outcome = await withStore(async (store) => {
      const lead = store.leads.find((item) => item.id === leadId);
      if (!lead || !lead.autoFollowup || lead.status === "purchased" || lead.status === "paused") {
        return "skip" as const;
      }
      if (!lead.nextFollowupAt || new Date(lead.nextFollowupAt).getTime() > Date.now()) {
        return "skip" as const;
      }

      const steps = activeSequence(store, lead.stage);
      let step = steps[lead.nextStepIndex];
      if (!step) {
        const first = nextEnabledStep(steps, 0);
        if (first === -1) {
          keepFollowing(lead);
          lead.nextStepIndex = 0;
          lead.nextFollowupAt = computeFollowupAt({
            from: new Date(),
            delayMinutes: REPEAT_UNTIL_PURCHASE_MINUTES,
            sendAtTime: null,
            windowStart: store.settings.followupWindowStart || "09:30",
            windowEnd: store.settings.followupWindowEnd || "20:00",
            respectWindow: true,
          }).toISOString();
          touchLead(lead);
          return "skip" as const;
        }
        lead.nextStepIndex = first;
        step = steps[first];
      }

      lead.nextFollowupAt = null;
      const result = await deliverStep(store, lead, step);
      if (result.ok) {
        scheduleAfterSend(lead, store, lead.nextStepIndex);
        return "sent" as const;
      }
      lead.nextFollowupAt = new Date(Date.now() + 15 * 60 * 1000).toISOString();
      return "failed" as const;
    });

    if (outcome === "sent") sent += 1;
    if (outcome === "failed") failed += 1;
    await new Promise((resolve) => setTimeout(resolve, 120));
  }

  const festive = await processDueFestiveOffers(Math.min(8, limit));
  return { processed: dueIds.length, sent, failed, festive };
}

export async function sendNow(leadId: string) {
  return withStore(async (store) => {
    const lead = store.leads.find((item) => item.id === leadId);
    if (!lead) throw new Error("Lead not found");
    if (!lead.autoFollowup || lead.status === "purchased") {
      throw new Error("This lead is out of auto follow-up");
    }
    const steps = activeSequence(store, lead.stage);
    const step = steps[lead.nextStepIndex] ?? steps.at(-1);
    if (!step) throw new Error("No follow-up step left");
    const result = await deliverStep(store, lead, step);
    if (result.ok) scheduleAfterSend(lead, store, lead.nextStepIndex);
    return { lead, result };
  });
}

export async function markBooked(leadId: string, source: "staff" | "whatsapp") {
  return withStore(async (store) => {
    const lead = store.leads.find((item) => item.id === leadId);
    if (!lead) throw new Error("Lead not found");
    if (lead.status === "purchased") {
      throw new Error("Lead already purchased and is out of auto follow-up");
    }

    if (lead.stage === "booking" && lead.bookedAt) {
      appendMessage(store, {
        leadId: lead.id,
        direction: source === "whatsapp" ? "in" : "out",
        channel: source === "whatsapp" ? "whatsapp" : "system",
        kind: source === "whatsapp" ? "button" : "system",
        body: "Booked button pressed again. Booking follow-up already running.",
        status: source === "whatsapp" ? "received" : "sent",
      });
      return lead;
    }

    lead.stage = "booking";
    lead.status = "booked";
    lead.autoFollowup = true;
    lead.bookedAt = new Date().toISOString();
    lead.nextStepIndex = 0;
    lead.nextFollowupAt = new Date().toISOString();
    lead.lastError = null;
    touchLead(lead);

    appendMessage(store, {
      leadId: lead.id,
      direction: source === "whatsapp" ? "in" : "out",
      channel: source === "whatsapp" ? "whatsapp" : "system",
      kind: source === "whatsapp" ? "button" : "system",
      body: "Booked button pressed. Booking WhatsApp with Purchase button will be sent.",
      status: source === "whatsapp" ? "received" : "sent",
    });

    const step = activeSequence(store, "booking")[0];
    if (step) {
      const result = await deliverStep(store, lead, step);
      if (result.ok) scheduleAfterSend(lead, store, 0);
    }

    return lead;
  });
}

export async function markPurchased(leadId: string, source: "staff" | "whatsapp") {
  return withStore(async (store) => {
    const lead = store.leads.find((item) => item.id === leadId);
    if (!lead) throw new Error("Lead not found");

    lead.stage = "sold";
    lead.status = "purchased";
    lead.autoFollowup = false;
    lead.nextFollowupAt = null;
    lead.purchasedAt = new Date().toISOString();
    touchLead(lead);

    appendMessage(store, {
      leadId: lead.id,
      direction: source === "whatsapp" ? "in" : "out",
      channel: source === "whatsapp" ? "whatsapp" : "system",
      kind: source === "whatsapp" ? "button" : "system",
      body: "Purchase button pressed. Lead is now out of auto follow-up.",
      status: source === "whatsapp" ? "received" : "sent",
    });

    const settings = store.settings;
    const body = interpolate(PURCHASE_THANKS_BODY, lead, settings);
    const result = await sendLeadWhatsApp(settings, {
      name: lead.name,
      phone: lead.phone,
      model: lead.model,
      text: body,
      templateId: settings.purchaseTemplateId,
      preferTemplate: true,
      sessionWindowOpen: isOpenSessionWindow(lead.lastInboundAt),
    });

    appendMessage(store, {
      leadId: lead.id,
      direction: "out",
      channel: "whatsapp",
      kind: "template",
      body,
      templateId: settings.purchaseTemplateId,
      botspaceMessageId: result.messageId,
      status: result.ok ? (result.simulated ? "simulated" : "sent") : "failed",
      error: result.error,
    });

    if (!result.ok) lead.lastError = result.error ?? "Purchase thank-you WhatsApp failed";
    else lead.lastOutboundAt = new Date().toISOString();

    return lead;
  });
}

export function detectWhatsAppAction(text: string): "booked" | "purchase" | null {
  const value = text.toLowerCase().trim();
  if (!value) return null;
  if (
    /\bpurchase[d]?\b/.test(value) ||
    /\bbought\b/.test(value) ||
    /\bbuy\b/.test(value) ||
    value.includes("खरीद") ||
    value.includes("पेमेंट") ||
    value === "sold"
  ) {
    return "purchase";
  }
  if (
    /\bbooked\b/.test(value) ||
    /\bbooking\b/.test(value) ||
    /^book$/.test(value) ||
    value.includes("बुक") ||
    value.includes("बुकिंग")
  ) {
    return "booked";
  }
  return null;
}

export async function enqueueImportedLead(store: StoreData, lead: Lead, startNow: boolean) {
  if (!startNow) {
    lead.autoFollowup = false;
    lead.nextFollowupAt = null;
    lead.status = "paused";
    return;
  }
  lead.autoFollowup = true;
  lead.stage = "inquiry";
  lead.status = "following";
  lead.nextStepIndex = 0;
  const first = activeSequence(store, "inquiry")[0];
  if (first) {
    scheduleStep(lead, store.settings, first, new Date());
  } else {
    lead.nextFollowupAt = new Date().toISOString();
  }
}

export async function setLeadSchedule(leadId: string, nextFollowupAt: string | null) {
  return withStore((store) => {
    const lead = store.leads.find((item) => item.id === leadId);
    if (!lead) throw new Error("Lead not found");
    if (lead.status === "purchased") {
      throw new Error("Purchased leads stay out of auto follow-up");
    }
    lead.autoFollowup = true;
    if (lead.status === "paused" || lead.status === "exhausted") {
      lead.status = lead.stage === "booking" ? "booked" : "following";
    }
    lead.nextFollowupAt = nextFollowupAt;
    touchLead(lead);
    return lead;
  });
}

export function resumeFollowupUntilPurchased(store: StoreData) {
  for (const lead of store.leads) {
    if (lead.status === "purchased" || lead.status === "paused") continue;
    const stuck =
      lead.status === "exhausted" ||
      (lead.autoFollowup && !lead.nextFollowupAt);
    if (!stuck && lead.autoFollowup) continue;
    keepFollowing(lead);
    const steps = activeSequence(store, lead.stage);
    const index = steps[lead.nextStepIndex] ? lead.nextStepIndex : 0;
    lead.nextStepIndex = index;
    const step = steps[index];
    if (step) {
      const delayMinutes =
        step.delayMinutes > 0 ? step.delayMinutes : REPEAT_UNTIL_PURCHASE_MINUTES;
      lead.nextFollowupAt = computeFollowupAt({
        from: new Date(),
        delayMinutes,
        sendAtTime: step.sendAtTime,
        windowStart: store.settings.followupWindowStart || "09:30",
        windowEnd: store.settings.followupWindowEnd || "20:00",
        respectWindow: true,
      }).toISOString();
    } else {
      lead.nextFollowupAt = new Date(Date.now() + REPEAT_UNTIL_PURCHASE_MINUTES * 60 * 1000).toISOString();
    }
    touchLead(lead);
  }
}

export function rescheduleWaitingLeads(store: StoreData) {
  const now = Date.now();
  for (const lead of store.leads) {
    if (!lead.autoFollowup || lead.status === "purchased" || lead.status === "paused") {
      continue;
    }
    const steps = activeSequence(store, lead.stage);
    const step = steps[lead.nextStepIndex];
    if (!step) continue;
    const from = lead.lastOutboundAt ? new Date(lead.lastOutboundAt) : new Date();
    scheduleStep(lead, store.settings, step, from, { respectWindow: true });
    if (lead.nextFollowupAt && new Date(lead.nextFollowupAt).getTime() < now) {
      lead.nextFollowupAt = new Date().toISOString();
    }
    touchLead(lead);
  }
}

export async function setLeadPaused(leadId: string, paused: boolean) {
  return withStore((store) => {
    const lead = store.leads.find((item) => item.id === leadId);
    if (!lead) throw new Error("Lead not found");
    if (lead.status === "purchased") throw new Error("Purchased leads stay out of auto follow-up");
    if (paused) {
      lead.status = "paused";
      lead.autoFollowup = false;
      lead.nextFollowupAt = null;
    } else {
      lead.autoFollowup = true;
      lead.status = lead.stage === "booking" ? "booked" : "following";
      const steps = activeSequence(store, lead.stage);
      const step = steps[lead.nextStepIndex] ?? steps[0];
      if (step) {
        lead.nextStepIndex = steps[lead.nextStepIndex] ? lead.nextStepIndex : 0;
        scheduleStep(lead, store.settings, step, new Date());
      } else {
        lead.nextFollowupAt = new Date().toISOString();
      }
    }
    touchLead(lead);
    return lead;
  });
}

export async function applyDeliveryUpdate(delivery: ParsedDelivery) {
  return withStore((store) => {
    const byId = delivery.messageId
      ? store.messages.find((message) => message.botspaceMessageId === delivery.messageId)
      : undefined;
    const byPhone =
      !byId && delivery.phone
        ? store.messages.find((message) => {
            if (message.direction !== "out" || message.status === "failed") return false;
            const lead = store.leads.find((item) => item.id === message.leadId);
            if (!lead) return false;
            return lead.phone
              .replace(/\D/g, "")
              .endsWith(delivery.phone!.replace(/\D/g, "").slice(-10));
          })
        : undefined;
    const message = byId ?? byPhone;
    if (!message) return { updated: false as const };

    const lead = store.leads.find((item) => item.id === message.leadId);
    if (delivery.status === "failed") {
      const error = explainWhatsAppError(
        delivery.failedReason || "WhatsApp delivery failed",
      );
      message.status = "failed";
      message.error = error;
      if (lead) {
        lead.lastError = error;
        lead.status = "failed";
        if (!lead.nextFollowupAt) {
          lead.nextFollowupAt = new Date(Date.now() + 15 * 60 * 1000).toISOString();
        }
        touchLead(lead);
      }
    } else if (message.status === "failed") {
      message.status = "sent";
      message.error = undefined;
      if (lead?.status === "failed") {
        lead.status = lead.stage === "booking" ? "booked" : "following";
        lead.lastError = null;
        touchLead(lead);
      }
    }

    return { updated: true as const, leadId: message.leadId, status: delivery.status };
  });
}
