# Архитектура

Полный документ: https://claude.ai/artifact/9h3KrRjmaGJC6Rryqerc6D

## Модули и где они в коде

| Модуль | Код | Внешние интеграции (порты) |
|---|---|---|
| Кошелёк и ledger | `services/wallet` | — |
| Агрегатор игр | `services/game-gateway`, `apps/platform-api/src/modules/games` | `aggregator.Adapter` |
| Аккаунты игроков | `modules/accounts` | SMS/email (позже) |
| KYC/AML | `modules/kyc` | `KycProvider` (Sumsub, Onfido, Veriff) |
| Платежи | `modules/payments` | `PspProvider`, `CryptoCustody`, `AddressScreening` |
| Бонусы и промо | `modules/bonus` | фриспины через агрегатор |
| Аффилиаты | `modules/affiliates` | постбэки |
| Риск и фрод | `modules/risk` | SEON, Fingerprint (позже) |
| Ответственная игра | `modules/responsible-gaming` | национальные реестры |
| Саппорт и CRM | `modules/support` | Intercom/Zendesk, Smartico/Optimove |
| Бэк-офис | `modules/backoffice`, `apps/backoffice` | BI |
| Комплаенс (лицензии, рынки) | `modules/compliance`, `config/` | — |

## Правила

1. Любое движение денег — транзакция в `wallet` с ключом идемпотентности. Модули не хранят балансы.
2. Суммы — целые числа в минорных единицах. Никаких float.
3. Правила лицензии берутся из `config/jurisdictions`, а не из кода.
4. Модули общаются через события шины; синхронно вызывают только wallet и, перед выводом, risk.
5. Внешние провайдеры подключаются через порт (интерфейс) и адаптер. Доменный код не знает имя вендора.

## ADR

- [0001 Гибрид и модульный монолит](adr/0001-hybrid-modular-monolith.md)
