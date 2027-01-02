# src/components/social/: friends and chat

Friends, chat, the activity feed and finding players. Follows `src/components/CLAUDE.md` (props in, events out, data from hooks, looks from `kit/`). Player search always goes through `PlayerSearch` (react-standards §4).

| File | Holds |
|---|---|
| `FriendsList.tsx` | The own profile's friends: accepted friends, incoming requests, and a search to add one |
| `FriendButton.tsx` | The friend button on a profile (Add, Pending, Accept, Friends, Remove) |
| `FriendsLeaderboard.tsx` | The player against their friends, on their own profile |
| `InviteByName.tsx` | Inviting a player by name: copies the link and sends a notification |
| `PlayerSearch.tsx` | The search box for a player by name or username, with results in a dropdown |
| `ChatPanel.tsx` | A match's or group's chat |
| `GlobalChat.tsx` | The site-wide chat as a floating bubble |
| `ActivityFeed.tsx` | Recent activity for signed-in players (head-to-head games as one line) |
