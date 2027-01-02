require('dotenv').config();

async function testarEmail() {
    try {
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
                        {
                            email: process.env.EMAIL_FROM
                        }
                    ],
                    subject: 'Teste de envio - PI4',
                    htmlContent: `
                        <h2>Laboratório Catarina Domingos</h2>
                        <p>O sistema de envio de emails está a funcionar!</p>
                    `
                })
            }
        );

        const dados = await resposta.json();

        if (!resposta.ok) {
            throw new Error(dados.message || 'Erro no envio');
        }

        console.log('Email aceite pelo Brevo!');
        console.log('ID da mensagem:', dados.messageId);

    } catch (erro) {
        console.error('Erro ao enviar email:', erro.message);
    }
}

testarEmail();