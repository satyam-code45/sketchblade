// The room pass the server hands out after checking a room's password. Kept per
// room in localStorage and sent with every board, chat and assistant request.
export const roomPassKey = (roomId: string | number) => `roomToken:${roomId}`;

export function roomHeaders(roomId: string | number): Record<string, string> {
  return {
    authorization: localStorage.getItem("token") ?? "",
    "x-room-token": localStorage.getItem(roomPassKey(roomId)) ?? "",
  };
}
