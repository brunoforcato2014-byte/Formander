# Protocol draft

Reserved opaque identifiers: RoomId, MatchId, SeatId, PlayerId, ProtocolVersion, EngineVersion, CatalogVersion, StateSequence, messageId and host epoch. The host runs Phase and has access to complete state. The Durable Object will own room membership, ordering and host lease. Guests must receive seat-specific projections; CSS concealment is insufficient. No gameplay protocol is implemented yet.
