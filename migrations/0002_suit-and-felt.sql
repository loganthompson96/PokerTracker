-- Up Migration

-- Each player's card suit shows to everyone. Their felt is the table colour
-- they see. New players are dealt a random suit so a night's hand is mixed.
ALTER TABLE users
    ADD COLUMN suit TEXT NOT NULL
        DEFAULT ((ARRAY['spade', 'heart', 'diamond', 'club'])[floor(random() * 4)::int + 1])
        CHECK (suit IN ('spade', 'heart', 'diamond', 'club')),
    ADD COLUMN felt TEXT NOT NULL DEFAULT 'navy'
        CHECK (felt IN ('navy', 'green', 'red', 'purple', 'black'));

-- Down Migration

ALTER TABLE users DROP COLUMN suit, DROP COLUMN felt;
