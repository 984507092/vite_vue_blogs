"""Local trusted fixture operations. Never expose this CLI as a public tool."""
import argparse
import json
import os
import secrets

from .main import locations
from .login import demo_password_location, initialize_credentials
from .security import issue_token
from .service import OrderService
from .storage import Store


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    sub = parser.add_subparsers(dest="command", required=True)
    sub.add_parser("init")
    token = sub.add_parser("token")
    token.add_argument("user", choices=["buyer-a", "buyer-b", "warehouse-a"])
    token.add_argument("--ttl", type=int, default=900)
    payment = sub.add_parser("payment")
    payment.add_argument("order_id")
    payment.add_argument("--tenant", required=True)
    payment.add_argument("--event", required=True)
    payment.add_argument("--payment", help="Stable fixture capture ID; defaults to fixture-payment:<order-id>")
    payment.add_argument("--amount-minor", type=int, required=True)
    args = parser.parse_args()
    filename, keyfile = locations()
    if args.command == "init":
        keyfile.parent.mkdir(parents=True, exist_ok=True)
        try:
            fd = os.open(keyfile, os.O_WRONLY | os.O_CREAT | os.O_EXCL, 0o600)
        except FileExistsError:
            pass
        else:
            with os.fdopen(fd, "wb") as output:
                output.write(secrets.token_bytes(32))
        store = Store(filename)
        initialize_credentials(store, demo_password_location(store))
        print("Initialized local fixture database, signing key and login file; existing data and credentials preserved")
    elif args.command == "token":
        if not 1 <= args.ttl <= 3600:
            parser.error("--ttl must be 1..3600 seconds")
        print(issue_token(args.user, keyfile.read_bytes(), ttl=args.ttl))
    else:
        service = OrderService(Store(filename))
        print(json.dumps(service.record_payment(tenant_id=args.tenant, order_id=args.order_id,
                                               event_id=args.event, amount_minor=args.amount_minor,
                                               payment_id=args.payment)))


if __name__ == "__main__":
    main()

