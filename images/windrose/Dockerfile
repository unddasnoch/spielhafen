FROM windroseserver/windroseserver:latest
USER root
COPY --chmod=755 run.sh /home/ue_user/run.sh
RUN sed -i 's/\r$//' /home/ue_user/run.sh && chown ue_user:ue_user /home/ue_user/run.sh
USER ue_user
WORKDIR /home/ue_user/app
ENTRYPOINT ["/home/ue_user/run.sh"]
