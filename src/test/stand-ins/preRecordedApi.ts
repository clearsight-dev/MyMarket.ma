/**
 * The pre-recorded shows' gateway calls for tests (src/test/setup.ts): no network. Every show reads as
 * not pre-recorded (so the Live screen plays it as a Zego show and the cards wait for its room's
 * picture) and no comment room hands out tickets, unless a test says otherwise:
 *
 * - `setTestPreRecordedRecord(id, record)`: what the gateway answers for that show's record (a raw
 *   record, through the real `toPreRecordedShow`), or an `Error` to fail the read.
 * - `setTestCommentsTicket(ticket)`: the ticket every room is handed.
 * - `testTicketNames()`: the names tickets were asked for under, in order.
 */
import type { CommentsTicket } from "@/core/services/preRecorded/api";
import { toPreRecordedShow, type PreRecordedShow } from "@/core/services/preRecorded/show";

const records = new Map<string, unknown>();
let ticket: CommentsTicket | Error = new Error("No comment room in tests");
let ticketNames: string[] = [];

export function setTestPreRecordedRecord(streamingId: string, record: unknown): void {
  records.set(streamingId, record);
}

export function setTestCommentsTicket(next: CommentsTicket | Error): void {
  ticket = next;
}

export function testTicketNames(): string[] {
  return [...ticketNames];
}

export function resetTestPreRecordedApi(): void {
  records.clear();
  ticket = new Error("No comment room in tests");
  ticketNames = [];
}

export class PreRecordedRequestError extends Error {
  constructor(readonly status: number) {
    super(`Live-selling API responded ${status}`);
    this.name = "PreRecordedRequestError";
  }
}

export async function readPreRecordedShow(streamingId: string): Promise<PreRecordedShow | null> {
  const record = records.get(streamingId);
  if (record instanceof Error) throw record;
  return toPreRecordedShow(record);
}

export async function fetchCommentsTicket(_streamingId: string, _viewerId: string, name: string): Promise<CommentsTicket> {
  ticketNames.push(name);
  if (ticket instanceof Error) throw ticket;
  return ticket;
}
