CREATE TABLE "journal_tags" (
	"owner" text NOT NULL,
	"key" text NOT NULL,
	"name" text NOT NULL,
	CONSTRAINT "journal_tags_owner_key_pk" PRIMARY KEY("owner","key")
);
