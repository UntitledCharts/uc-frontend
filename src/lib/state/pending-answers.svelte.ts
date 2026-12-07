import {
  answerInvite,
  answerOffer,
  fetchMyInvites,
  fetchMyOffers,
  socialFailure,
  type CollaboratorInvite,
  type NotificationAnswer,
  type OwnershipOffer,
} from "$lib/data/index.js";

// gone is one that expired or was withdrawn before the answer arrived
export type Answered = "accepted" | "declined" | "gone";

// the viewer's collaboration invites and ownership offers still waiting on them, and the ones answered here
export class PendingAnswers {
  invites = $state<CollaboratorInvite[]>([]);
  offers = $state<OwnershipOffer[]>([]);
  // the last load missed a list, what's here is from before it
  failed = $state(false);
  answered = $state<Record<string, Answered>>({});
  #key: string | null = null;
  #loads = 0;

  // another account starts over, and a load still on its way for the previous one lands nowhere
  forAccount(sessionKey: string | null): void {
    if (this.#key === sessionKey) return;
    this.#key = sessionKey;
    this.#loads++;
    this.invites = [];
    this.offers = [];
    this.failed = false;
    this.answered = {};
  }

  async load(fetchFn: typeof fetch, sessionKey: string): Promise<void> {
    this.forAccount(sessionKey);
    const mine = ++this.#loads;
    const [invites, offers] = await Promise.all([fetchMyInvites(fetchFn, sessionKey), fetchMyOffers(fetchFn, sessionKey)]);
    if (mine !== this.#loads) return;
    // one answered while this was on its way stays answered
    const open = (answer: NotificationAnswer) => !(PendingAnswers.id(answer) in this.answered);
    if (invites) this.invites = invites.filter((invite) => open(PendingAnswers.ofInvite(invite)));
    if (offers) this.offers = offers.filter((offer) => open(PendingAnswers.ofOffer(offer)));
    this.failed = !invites || !offers;
  }

  known(answer: NotificationAnswer): boolean {
    return this.pending(answer) || PendingAnswers.id(answer) in this.answered;
  }

  static ofInvite(invite: CollaboratorInvite): NotificationAnswer {
    return { kind: "invite", id: invite.id, expires: invite.expires_at };
  }

  static ofOffer(offer: OwnershipOffer): NotificationAnswer {
    return { kind: "offer", chartId: offer.chart_id, expires: offer.expires_at };
  }

  // a chart has one offer at a time, its expiry tells a later offer apart from the one a notification is about
  static id(answer: NotificationAnswer): string {
    return answer.kind === "invite" ? `invite:${answer.id}` : `offer:${answer.chartId}:${Date.parse(answer.expires)}`;
  }

  #ids = $derived(
    new Set([
      ...this.invites.map((invite) => PendingAnswers.id(PendingAnswers.ofInvite(invite))),
      ...this.offers.map((offer) => PendingAnswers.id(PendingAnswers.ofOffer(offer))),
    ]),
  );

  pending(answer: NotificationAnswer): boolean {
    return this.#ids.has(PendingAnswers.id(answer));
  }

  // null once it's settled, the error to show otherwise
  async answer(sessionKey: string, answer: NotificationAnswer, accept: boolean): Promise<string | null> {
    const res = answer.kind === "invite" ? await answerInvite(sessionKey, answer.id, accept) : await answerOffer(sessionKey, answer.chartId, accept);
    if (this.#key !== sessionKey) return null;
    const gone = !res.ok && (res.code === "error.collaboration.invite_not_found" || res.code === "error.ownership.offer_not_found");
    if (!res.ok && !gone) return socialFailure(res);
    const id = PendingAnswers.id(answer);
    this.answered = { ...this.answered, [id]: gone ? "gone" : accept ? "accepted" : "declined" };
    this.invites = this.invites.filter((invite) => PendingAnswers.id(PendingAnswers.ofInvite(invite)) !== id);
    this.offers = this.offers.filter((offer) => PendingAnswers.id(PendingAnswers.ofOffer(offer)) !== id);
    return null;
  }
}
