from synapse.api.errors import Codes, SynapseError


class RestrictedRooms:
    def __init__(self, config, api):
        api.register_third_party_rules_callbacks(
            on_create_room=self.on_create_room,
            check_event_allowed=self.check_event_allowed,
        )

    async def on_create_room(self, requester, request, is_requester_admin):
        if request.get("visibility", "private") != "private" or request.get("invite_3pid"):
            raise SynapseError(403, "CRYPT4 pilot rooms are invite-only", Codes.FORBIDDEN)
        request["preset"] = "private_chat"
        request["creation_content"] = {
            **request.get("creation_content", {}),
            "m.federate": False,
        }

    async def check_event_allowed(self, event, room_state):
        if event.type in {"m.room.message", "m.sticker", "m.reaction", "m.poll.start", "m.poll.response", "m.poll.end"}:
            return False, None
        if event.type == "m.room.join_rules":
            return event.content.get("join_rule") == "invite", None
        if event.type == "m.room.encryption":
            return event.content.get("algorithm") == "m.megolm.v1.aes-sha2", None
        if event.type == "m.room.history_visibility":
            return event.content.get("history_visibility") in {"joined", "invited", "shared"}, None
        return True, None
