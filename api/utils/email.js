async function enviarEmail({
    destinatario,
    assunto,
    conteudo,
    replyTo
}) {
    const resposta = await fetch(
        'https://api.brevo.com/v3/smtp/email',
        {
            method: 'POST',

            headers: {
                'accept': 'application/json',
                'api-key': process.env.BREVO_API_KEY,
                'content-type': 'application/json'
            },

            body: JSON.stringify({
                sender: {
                    name: 'Laboratório Catarina Domingos',
                    email: process.env.EMAIL_FROM
                },

                to: [
                    { email: destinatario }
                ],

                subject: assunto,
                htmlContent: conteudo,

                ...(replyTo
                    ? { replyTo: { email: replyTo } }
                    : {})
            })
        }
    );

    const dados = await resposta.json();

    if (!resposta.ok) {
        throw new Error(
            dados.message || 'Erro ao enviar email'
        );
    }

    return dados;
}

module.exports = { enviarEmail };