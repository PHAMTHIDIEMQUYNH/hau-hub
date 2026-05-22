FROM nginx:alpine

# Xóa file mặc định của nginx
RUN rm -rf /usr/share/nginx/html/*

# Copy toàn bộ code frontend vào thư mục web
COPY . /usr/share/nginx/html

# Mở cổng 80 (nginx mặc định)
EXPOSE 80