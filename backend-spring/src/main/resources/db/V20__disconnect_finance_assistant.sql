-- V20: the finance AI assistant is no longer part of the app (its code is kept in ai-service-python/app/agents/finance_agent.py).
DELETE FROM `journey_module_rule` WHERE `moduleCode` = 'FINANCE_ASSISTANT';
DELETE FROM `journey_module` WHERE `code` = 'FINANCE_ASSISTANT';
