import { LINK_FIELDS, noticeItemKey, type Say } from "../store/shareLink";
import type { NoticeLine, ToastMessage } from "../store/useAppStore";

/**
 * Every line of a share link's notice, in the words `say` gives: the opening
 * sentence, then one line for each thing the link had that the page does not
 * show as it was; or the one line saying the link could not be read (D23).
 * ShareNotice (SceneControls.tsx) shows these; moved here so a unit test can
 * read them (link notice, 2026-12-03). What each line is about is the name the
 * link's room gave it when the link opened (`noticeItems`), not the room
 * standing now.
 */
export function noticeLineTexts(toast: Pick<ToastMessage, "notice" | "noticeItems">, say: Say): string[] {
  const notice = toast.notice!;
  if (notice === "unreadable") return [say("share.notice.unreadable")];
  return [
    say("share.notice.except"),
    ...notice.map((line: NoticeLine, index) => {
      const field = LINK_FIELDS.find((candidate) => candidate.name === line.field)!;
      return say(`share.notice.${line.kind}`, {
        // Named when the link opened (openLink.ts); asked again only for a
        // notice put up without the names.
        item: say(toast.noticeItems?.[index] ?? noticeItemKey(line.field, line.to)),
        // A setting the link could not use, or left out, has no value of
        // its own to name, and its sentence names none (round 99c: a
        // cut-short link threw here and emptied the page).
        from:
          line.kind === "catalogue"
            ? (line.from ?? "")
            : line.kind === "fit" && line.from !== undefined
              ? field.show(line.from, say)
              : "",
        to: field.show(line.to, say),
      });
    }),
  ];
}
