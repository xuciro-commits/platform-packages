# Outbound Messaging Contract Design

## Purpose
Decouples customer communication apps (`crm`, `helpdesk`) from concrete SMTP/SMS connectors via `message.send/1`.
