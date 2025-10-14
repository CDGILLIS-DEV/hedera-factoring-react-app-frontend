import {
    Client,
    PrivateKey,
    AccountCreateTransaction,
    Hbar,
    TokenCreateTransaction,
    TokenType,
    TokenSupplyType,
    TokenId
} from "@hashgraph/sdk";
import dotenv from "dotenv";

dotenv.config();

async function createAccount(client: Client, key: PrivateKey) {
    const tx = new AccountCreateTransaction()
        .setKeyWithoutAlias(key.publicKey)
        .setInitialBalance(new Hbar(10));
    const res = await tx.execute(client);
    const receipt = await res.getReceipt(client);
    return receipt.accountId?.toString() ?? "";
}

async function createToken(client: Client, treasuryAccountId: string, treasuryKey: PrivateKey, type: "fungible" | "nft") {
    const tokenTx = await new TokenCreateTransaction()
        .setTokenName(type === "fungible" ? "DemoFungible" : "DemoNFT")
        .setTokenSymbol(type === "fungible" ? "DFT" : "DNFT")
        .setTokenType(type === "fungible" ? TokenType.FungibleCommon : TokenType.NonFungibleUnique)
        .setSupplyType(TokenSupplyType.Infinite)
        .setInitialSupply(type === "fungible" ? 1000 : 0)
        .freezeWith(client)
        .sign(treasuryKey);

    const res = await tokenTx.execute(client);
    const receipt = await res.getReceipt(client);
    return receipt.tokenId ?? TokenId.fromString("0.0.0");
}

async function main() {
    if (!process.env.OPERATOR_ID || !process.env.OPERATOR_KEY) {
        throw new Error("Missing OPERATOR_ID or OPERATOR_KEY in .env");
    }

    const client = Client.forTestnet().setOperator(process.env.OPERATOR_ID, process.env.OPERATOR_KEY);

    // Create ED25519 sender/reciever
    const edSenderKdy = PrivateKey.generateED25519();
    const edReceiverKey = PrivateKey.generateED25519()
    const edSenderId = await createAccount(client, edSenderKdy);
    const edRecieverId = await createAccount(client, edReceiverKey);

    // Create ECDA sender/receiver (with alias)
    const ecdsaSenderKey = PrivateKey.generateECDSA();
    const ecdsaReceiverKey = PrivateKey.generateECDSA();
    const ecdsaSenderId = await createAccount(client, ecdsaSenderKey);
    const ecdsaReceiverId = await createAccount(client, ecdsaReceiverKey);

    // Create sample tokens
    const fungibleToken = await createToken(client, edSenderId, edSenderKdy, "fungible");
    const nftToken = await createToken(client, edSenderId, edSenderKdy, "nft");

    // Build final JSON output
    const output = {
        ed25519: {
            sender: {
                accountId: edSenderId,
                privateKey: edSenderKdy.toString(),
                FungibleTokenId: fungibleToken.toString(),
                NftTokenId: nftToken.toString(),
            },
            receiver: {
                accountId: edRecieverId,
                privateKey: edReceiverKey.toStringDer(),
            },
        },
        ecdsaWithAlias: {
            sender: {
                accountId: ecdsaSenderId,
                privateKey: ecdsaSenderKey.toStringRaw(),
                FungibleTokenId: fungibleToken.toString(),
                NftTokenId: nftToken.toString(),
            },
            receiver: {
                accountId: ecdsaReceiverId,
                privateKey: ecdsaReceiverKey.toStringRaw(),
            },
        },
    };

    console.log(JSON.stringify(output, null, 2));
}

main().catch(console.error);

